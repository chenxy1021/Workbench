import { describe, expect, it, vi } from "vitest";
import {
  AI_DEFAULTS,
  chatCompletion,
  isAIConfigured,
  parseBreakdown,
  resolveAIConfig,
} from "@/lib/ai";

describe("AI 配置", () => {
  it("缺省时使用各家默认地址与模型", () => {
    expect(resolveAIConfig({})).toMatchObject(AI_DEFAULTS.openai);
    expect(resolveAIConfig({ "ai-provider": "ollama" }).baseUrl).toBe(
      AI_DEFAULTS.ollama.baseUrl
    );
  });

  it("读取自定义配置并去掉末尾斜杠", () => {
    const config = resolveAIConfig({
      "ai-provider": "anthropic",
      "ai-base-url": "https://proxy.example.com/",
      "ai-model": "claude-test",
      "ai-api-key": "sk-test",
    });

    expect(config.baseUrl).toBe("https://proxy.example.com");
    expect(config.model).toBe("claude-test");
  });

  it("Ollama 不强制 Key，OpenAI 需要", () => {
    expect(isAIConfigured({ provider: "ollama", baseUrl: "http://x", model: "m", apiKey: "" })).toBe(
      true
    );
    expect(isAIConfigured({ provider: "openai", baseUrl: "http://x", model: "m", apiKey: "" })).toBe(
      false
    );
  });
});

describe("chatCompletion", () => {
  it("OpenAI 兼容接口：拼接 /chat/completions 并解析 choices", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: " hello " } }] }), {
        status: 200,
      })
    );

    const text = await chatCompletion(
      { provider: "openai", baseUrl: "https://api.example.com/v1", model: "m", apiKey: "k" },
      "system",
      "user",
      fetchImpl as unknown as typeof fetch
    );

    expect(text).toBe("hello");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.example.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer k" }),
        signal: expect.any(AbortSignal),
      })
    );
  });

  it("Anthropic 接口：拼接 /v1/messages 并解析 content", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ content: [{ text: "结果是 42" }] }), { status: 200 })
    );

    const text = await chatCompletion(
      { provider: "anthropic", baseUrl: "https://api.anthropic.com", model: "m", apiKey: "k" },
      "system",
      "user",
      fetchImpl as unknown as typeof fetch
    );

    expect(text).toBe("结果是 42");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.anthropic.com/v1/messages",
      expect.objectContaining({
        headers: expect.objectContaining({ "x-api-key": "k" }),
      })
    );
  });

  it("HTTP 失败时抛出带状态码与响应片段的错误", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad key", { status: 401 }));

    await expect(
      chatCompletion(
        { provider: "openai", baseUrl: "https://x/v1", model: "m", apiKey: "k" },
        "s",
        "u",
        fetchImpl as unknown as typeof fetch
      )
    ).rejects.toThrow("HTTP 401");
  });

  it("200 但返回 HTML 错误页时给出非 JSON 错误与响应片段", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("<html><body>502 Bad Gateway</body></html>", { status: 200 })
    );

    await expect(
      chatCompletion(
        { provider: "ollama", baseUrl: "http://127.0.0.1:11434/v1", model: "m", apiKey: "" },
        "s",
        "u",
        fetchImpl as unknown as typeof fetch
      )
    ).rejects.toThrow(/非 JSON 响应.*502 Bad Gateway/);
  });

  it("请求超时映射为可读错误", async () => {
    const timeout = new Error("The operation was aborted due to timeout");
    timeout.name = "TimeoutError";
    const fetchImpl = vi.fn(async () => {
      throw timeout;
    });

    await expect(
      chatCompletion(
        { provider: "openai", baseUrl: "https://x/v1", model: "m", apiKey: "k" },
        "s",
        "u",
        fetchImpl as unknown as typeof fetch
      )
    ).rejects.toThrow("AI 请求超时");
  });
});

describe("parseBreakdown", () => {
  it("支持纯 JSON 与 ```json 代码块", () => {
    const raw = '```json\n[{"title":"实现登录","priority":"high","description":"覆盖边界"}]\n```';
    expect(parseBreakdown(raw)).toEqual([
      { title: "实现登录", priority: "high", description: "覆盖边界" },
    ]);
  });

  it("过滤空标题并把未知优先级归为 medium", () => {
    const raw = '[{"title":"  "},{"title":"补测试","priority":"unknown"}]';
    expect(parseBreakdown(raw)).toEqual([{ title: "补测试", priority: "medium", description: undefined }]);
  });

  it("无法解析时给出明确错误", () => {
    expect(() => parseBreakdown("抱歉，我无法完成")).toThrow("无法解析");
    expect(() => parseBreakdown("[]")).toThrow("没有拆出有效任务");
  });
});
