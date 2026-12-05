import { AIBreakdownItem, AIProvider, TaskPriority } from "@/types/workbench";

export interface AIConfig {
  provider: AIProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const PROVIDERS: AIProvider[] = ["openai", "anthropic", "ollama"];
const PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];

export const AI_DEFAULTS: Record<AIProvider, { baseUrl: string; model: string }> = {
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  anthropic: { baseUrl: "https://api.anthropic.com", model: "claude-sonnet-4-5" },
  ollama: { baseUrl: "http://127.0.0.1:11434/v1", model: "llama3.2" },
};

/** 从 settings 表还原 AI 配置；缺省时给出各家的默认地址与模型 */
export function resolveAIConfig(settings: Record<string, string>): AIConfig {
  const provider = PROVIDERS.includes(settings["ai-provider"] as AIProvider)
    ? (settings["ai-provider"] as AIProvider)
    : "openai";
  const defaults = AI_DEFAULTS[provider];
  return {
    provider,
    baseUrl: (settings["ai-base-url"] || defaults.baseUrl).replace(/\/+$/, ""),
    model: settings["ai-model"] || defaults.model,
    apiKey: settings["ai-api-key"] || "",
  };
}

/** Ollama 本地服务不强制 Key；OpenAI / Anthropic 需要配置 Key */
export function isAIConfigured(config: AIConfig): boolean {
  if (config.provider === "ollama") return Boolean(config.baseUrl && config.model);
  return Boolean(config.apiKey && config.model);
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** 本地 Ollama 或远程接口无响应时，不能把服务端路由一直挂住 */
const AI_TIMEOUT_MS = 45_000;

function trimSnippet(text: string, limit = 200): string {
  return text.replace(/\s+/g, " ").trim().slice(0, limit);
}

function parseJsonBody<T>(body: string): T {
  try {
    return JSON.parse(body) as T;
  } catch {
    // 自定义 baseUrl / 反向代理常返回 502 HTML 错误页
    throw new Error(`AI 返回了非 JSON 响应：${trimSnippet(body) || "（空响应）"}`);
  }
}

async function postAI(
  fetchImpl: FetchLike,
  url: string,
  init: Omit<RequestInit, "signal">
): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(AI_TIMEOUT_MS) });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new Error(`AI 请求超时（${AI_TIMEOUT_MS / 1000} 秒），请检查网络、Base URL 或本地模型状态`);
    }
    throw error;
  }
}

/** 调用 OpenAI 兼容接口（OpenAI / Ollama）或 Anthropic Messages 接口 */
export async function chatCompletion(
  config: AIConfig,
  system: string,
  user: string,
  fetchImpl: FetchLike = fetch
): Promise<string> {
  if (!isAIConfigured(config)) {
    throw new Error("AI 尚未配置，请在工作区的「设置」里填写服务商与模型");
  }

  if (config.provider === "anthropic") {
    const endpoint = /\/v1$/i.test(config.baseUrl)
      ? `${config.baseUrl}/messages`
      : `${config.baseUrl}/v1/messages`;
    const res = await postAI(fetchImpl, endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 1200,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`AI 请求失败（HTTP ${res.status}）：${trimSnippet(body)}`);
    const parsed = parseJsonBody<{ content?: Array<{ text?: string }> }>(body);
    const text = parsed.content?.map((item) => item.text ?? "").join("").trim();
    if (!text) throw new Error("AI 没有返回内容");
    return text;
  }

  const res = await postAI(fetchImpl, `${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`AI 请求失败（HTTP ${res.status}）：${trimSnippet(body)}`);

  const parsed = parseJsonBody<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(body);
  const text = parsed.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI 没有返回内容");
  return text;
}

/** 从可能带 ```json 代码块的输出里提取任务数组 */
export function parseBreakdown(raw: string): AIBreakdownItem[] {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end <= start) throw new Error("AI 返回的任务格式无法解析");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new Error("AI 返回的任务格式无法解析");
  }
  if (!Array.isArray(parsed)) throw new Error("AI 返回的任务格式无法解析");

  const items: AIBreakdownItem[] = [];
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const title = typeof record.title === "string" ? record.title.trim() : "";
    if (!title) continue;
    const priority = PRIORITIES.includes(record.priority as TaskPriority)
      ? (record.priority as TaskPriority)
      : "medium";
    items.push({
      title: title.slice(0, 160),
      description:
        typeof record.description === "string" ? record.description.slice(0, 600) : undefined,
      priority,
    });
    if (items.length >= 12) break;
  }

  if (items.length === 0) throw new Error("AI 没有拆出有效任务");
  return items;
}

export const AI_PROMPTS = {
  breakdown: [
    "你是一个任务拆解助手。把用户的一句话目标拆成 3-8 条可执行的工程/工作待办。",
    '只输出 JSON 数组，不要任何解释。每项形如 {"title":"...","description":"...","priority":"low|medium|high|urgent"}。',
    "title 用动词开头、不超过 40 字；description 补充验收点；priority 按紧急程度判断。",
  ].join("\n"),

  explain: "你是一名资深工程师。用简洁的中文解释这段代码做了什么、关键边界与潜在坑，必要时给出改进建议。",

  comment:
    "你是一名资深工程师。为这段代码补充关键注释，保持原有语言与结构；直接输出加好注释的完整代码，不要额外解释。",

  convert: (language: string) =>
    `你是一名资深工程师。把这段代码转换为 ${language}，保持行为一致并遵循该语言惯例；只输出转换后的完整代码。`,

  commit:
    "你是一名严格遵守 Conventional Commits 的工程师。根据 git diff 生成一条中文 commit message：第一行 type(scope): 摘要（不超过 72 字符），空一行后可补充要点。只输出 commit message。",
};
