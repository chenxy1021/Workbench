import { z } from "zod";

/**
 * 请求体校验。
 * 所有 API 路由在读写 SQLite 之前先经过这里的 schema：
 * - 字段白名单：z.object 会丢弃未声明的字段，避免脏字段落库；
 * - 枚举约束：状态、优先级、动作只能是已知取值；
 * - 统一错误文案：只回传第一条错误，保持接口轻量。
 */

const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const PROJECT_STATUSES = ["active", "wrapping", "stalled", "paused", "archived"] as const;
const PROJECT_KINDS = ["code", "content", "general"] as const;
const AUTOMATION_PROBES = ["dir_mtime", "heartbeat_file", "port"] as const;
const RESEARCH_VERDICTS = ["pending", "followup", "decided", "dropped"] as const;
const RESOURCE_TYPES = ["server", "local_service", "account", "credential", "other"] as const;
const RESOURCE_STATUSES = ["online", "offline", "unknown", "expired"] as const;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 零 Secret：识别常见真实 token 特征。
 * 凭证位置只允许写「存在哪」，一旦像原文就直接拒绝保存。
 */
const SECRET_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_-]{16,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{10,}\./,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

export function looksLikeSecret(text: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(text));
}

const credentialLocationSchema = z
  .string()
  .trim()
  .max(500, "凭证位置过长")
  .refine((value) => !looksLikeSecret(value), {
    message: "只填凭证存在哪里（如 1Password 条目 / 环境变量名），不要填密钥原文",
  });

const optionalDateSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || DATE_PATTERN.test(value) || !Number.isNaN(Date.parse(value)), {
    message: "日期格式不合法",
  })
  .nullable()
  .optional();

const idSchema = z.coerce
  .number({ error: "缺少或非法的 ID" })
  .int("ID 必须为整数")
  .positive("ID 必须为正整数");
const flagSchema = z.number().int().min(0, "标记只能为 0 或 1").max(1, "标记只能为 0 或 1");

/** 必填字符串：缺字段、空白都回传同一句中文提示 */
function requiredString(message: string) {
  return z.string({ error: message }).trim().min(1, message);
}

export const taskCreateSchema = z.object({
  title: requiredString("任务标题不能为空"),
  description: z.string().optional(),
  status: z.enum(TASK_STATUSES, "任务状态不合法").optional(),
  priority: z.enum(TASK_PRIORITIES, "优先级不合法").optional(),
  tags: z.string().optional(),
  due_date: z.string().nullable().optional(),
  project_id: idSchema.nullable().optional(),
  pinned_date: z.string().regex(DATE_PATTERN, "钉选日期格式不合法").nullable().optional(),
});

export const taskUpdateSchema = z.object({
  id: idSchema,
  title: requiredString("任务标题不能为空").optional(),
  description: z.string().optional(),
  status: z.enum(TASK_STATUSES, "任务状态不合法").optional(),
  priority: z.enum(TASK_PRIORITIES, "优先级不合法").optional(),
  tags: z.string().optional(),
  due_date: z.string().nullable().optional(),
  project_id: idSchema.nullable().optional(),
  pinned_date: z.string().regex(DATE_PATTERN, "钉选日期格式不合法").nullable().optional(),
});

export const bookmarkCreateSchema = z.object({
  title: requiredString("书签标题不能为空"),
  url: requiredString("书签网址不能为空"),
  icon: z.string().optional(),
  category: z.string().optional(),
});

export const bookmarkUpdateSchema = z.object({
  id: idSchema,
  action: z.enum(["click"], "未知的书签操作").optional(),
  title: requiredString("书签标题不能为空").optional(),
  url: requiredString("书签网址不能为空").optional(),
  icon: z.string().optional(),
  category: z.string().optional(),
});

export const noteCreateSchema = z.object({
  title: requiredString("笔记标题不能为空"),
  content: z.string().optional(),
  category: z.string().optional(),
  is_snippet: flagSchema.optional(),
  language: z.string().optional(),
  is_pinned: flagSchema.optional(),
});

export const noteUpdateSchema = z.object({
  id: idSchema,
  title: requiredString("笔记标题不能为空").optional(),
  content: z.string().optional(),
  category: z.string().optional(),
  is_snippet: flagSchema.optional(),
  language: z.string().optional(),
  is_pinned: flagSchema.optional(),
});

export const projectCreateSchema = z.object({
  name: requiredString("项目名称不能为空"),
  path: requiredString("项目路径不能为空"),
  description: z.string().optional(),
  category: z.string().optional(),
  ide: z.string().optional(),
  status: z.enum(PROJECT_STATUSES, "项目状态不合法").optional(),
  next_step: z.string().max(300, "下一步描述过长").optional(),
  kind: z.enum(PROJECT_KINDS, "项目类型不合法").optional(),
});

export const projectTouchSchema = z.object({
  id: idSchema,
});

export const projectUpdateSchema = z.object({
  id: idSchema,
  name: requiredString("项目名称不能为空").optional(),
  path: requiredString("项目路径不能为空").optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  ide: z.string().optional(),
  status: z.enum(PROJECT_STATUSES, "项目状态不合法").optional(),
  next_step: z.string().max(300, "下一步描述过长").optional(),
  kind: z.enum(PROJECT_KINDS, "项目类型不合法").optional(),
});

export const promptCreateSchema = z.object({
  title: requiredString("提示词标题不能为空"),
  prompt: requiredString("提示词内容不能为空"),
  category: z.string().optional(),
  tags: z.string().optional(),
});

export const systemOpenSchema = z.object({
  targetPath: requiredString("缺少目标路径"),
  app: z.string().optional(),
});

export const portKillSchema = z.object({
  pid: z.coerce
    .number({ error: "缺少或非法的进程 ID" })
    .int("进程 ID 必须为整数")
    .positive("进程 ID 必须为正整数"),
});

export const projectScriptRunSchema = z.object({
  id: idSchema,
  script: requiredString("缺少脚本名称"),
});

export const focusRecordSchema = z.object({
  taskId: z.coerce.number().int().positive().nullable().optional(),
  seconds: z.coerce
    .number({ error: "缺少专注时长" })
    .int("专注时长必须为整数")
    .positive("专注时长必须大于 0")
    .max(24 * 3600, "单次专注时长过长"),
});

export const inboxCreateSchema = z.object({
  content: requiredString("收件箱内容不能为空").max(20000, "内容过长"),
});

export const inboxConvertSchema = z.object({
  id: idSchema,
  target: z.enum(["bookmark", "note", "task"], "未知的转换目标"),
});

export const automationCreateSchema = z.object({
  name: requiredString("自动化名称不能为空").max(80, "名称过长"),
  description: z.string().max(300).optional(),
  cadence_minutes: z.coerce.number().int().min(0).max(60 * 24 * 30).optional(),
  probe: z.enum(AUTOMATION_PROBES, "未知的探针类型").optional(),
  target: z.string().trim().max(500).optional(),
  on_demand: flagSchema.optional(),
  enabled: flagSchema.optional(),
});

export const automationUpdateSchema = automationCreateSchema.partial().extend({
  id: idSchema,
  last_run_at: z.string().max(100).nullable().optional(),
  last_output: z.string().max(2000).nullable().optional(),
});

export const goalCreateSchema = z.object({
  title: requiredString("目标名称不能为空").max(120, "目标名称过长"),
  current_value: z.number().finite().nullable().optional(),
  target_value: z.number().finite(),
  unit: z.string().trim().max(20).optional(),
  deadline: optionalDateSchema,
  source: z.string().trim().max(120).optional(),
  project_id: idSchema.nullable().optional(),
});

export const goalUpdateSchema = goalCreateSchema.partial().extend({
  id: idSchema,
  synced_at: z.string().max(100).nullable().optional(),
});

export const researchCreateSchema = z.object({
  question: requiredString("调研问题不能为空").max(500, "问题过长"),
  source_url: z.string().trim().max(500).optional(),
  conclusion: z.string().max(5000).optional(),
  verdict: z.enum(RESEARCH_VERDICTS, "未知的调研结论状态").optional(),
});

export const researchUpdateSchema = researchCreateSchema.partial().extend({
  id: idSchema,
});

export const resourceCreateSchema = z.object({
  name: requiredString("资源名称不能为空").max(120, "资源名称过长"),
  type: z.enum(RESOURCE_TYPES, "未知的资源类型").optional(),
  purpose: z.string().max(300).optional(),
  status: z.enum(RESOURCE_STATUSES, "未知的资源状态").optional(),
  credential_location: credentialLocationSchema.optional(),
  expires_at: optionalDateSchema,
  open_url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || /^https?:\/\//i.test(value), {
      message: "打开链接仅支持 http/https",
    })
    .nullable()
    .optional(),
  project_id: idSchema.nullable().optional(),
});

export const resourceUpdateSchema = resourceCreateSchema.partial().extend({
  id: idSchema,
});

export const aiConfigSchema = z.object({
  provider: z.enum(["openai", "anthropic", "ollama"], "未知的 AI 服务商"),
  baseUrl: z.string().trim().max(500).optional(),
  model: z.string().trim().max(120).optional(),
  apiKey: z.string().max(500).optional(),
});

export const aiRunSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("breakdown"),
    input: requiredString("请先输入要拆解的目标").max(4000, "输入过长"),
  }),
  z.object({
    action: z.literal("note"),
    noteAction: z.enum(["explain", "comment", "convert"], "未知的 AI 动作"),
    content: requiredString("内容不能为空").max(20000, "内容过长"),
    language: z.string().trim().max(40).optional(),
  }),
  z.object({
    action: z.literal("commit"),
    projectId: idSchema,
  }),
]);

export const feedSourceSchema = z.object({
  id: z.string().max(200).optional(),
  type: z.enum(["rss", "github"], "未知的订阅类型"),
  label: z.string().trim().min(1, "订阅源名称不能为空").max(80),
  url: z.string().trim().url("订阅地址不合法").max(500),
});

export const feedsSaveSchema = z.object({
  sources: z.array(feedSourceSchema).max(12),
});

export const backupSyncSchema = z.object({
  repoPath: requiredString("缺少备份仓库路径").max(500),
});

export const settingPutSchema = z.object({
  key: z
    .string({ error: "缺少设置项" })
    .trim()
    .min(1, "缺少设置项")
    .max(80, "设置项名称过长")
    .regex(/^[a-z0-9-]+$/, "设置项名称不合法"),
  value: z.string({ error: "缺少设置内容" }).max(20000, "设置内容过长"),
});

// 导入数据沿用导出格式：id / 时间戳会被忽略，其余字段做白名单与类型校验
const importBookmarkSchema = z.object({
  title: requiredString("书签标题不能为空"),
  url: requiredString("书签网址不能为空"),
  icon: z.string().optional(),
  category: z.string().optional(),
  sort_order: z.number().optional(),
  clicks: z.number().optional(),
});

const importTaskSchema = z.object({
  id: z.number().int().positive().optional(),
  title: requiredString("任务标题不能为空"),
  description: z.string().optional(),
  status: z.enum(TASK_STATUSES, "任务状态不合法").optional(),
  priority: z.enum(TASK_PRIORITIES, "优先级不合法").optional(),
  tags: z.string().optional(),
  due_date: z.string().nullable().optional(),
  project_id: z.number().int().positive().nullable().optional(),
  pinned_date: z.string().regex(DATE_PATTERN).nullable().optional(),
  completed_at: z.string().nullable().optional(),
  focus_seconds: z.number().int().min(0).optional(),
});

const importNoteSchema = z.object({
  title: requiredString("笔记标题不能为空"),
  content: z.string().optional(),
  category: z.string().optional(),
  is_snippet: flagSchema.optional(),
  language: z.string().optional(),
  is_pinned: flagSchema.optional(),
});

const importProjectSchema = z.object({
  id: z.number().int().positive().optional(),
  name: requiredString("项目名称不能为空"),
  path: requiredString("项目路径不能为空"),
  description: z.string().optional(),
  category: z.string().optional(),
  ide: z.string().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  next_step: z.string().max(300).optional(),
  kind: z.enum(PROJECT_KINDS).optional(),
  updated_at: z.string().nullable().optional(),
});

const importInboxSchema = z.object({
  content: requiredString("收件箱内容不能为空").max(20000),
  kind: z.enum(["link", "code", "text"]).optional(),
  created_at: z.string().optional(),
});

const importFocusSessionSchema = z.object({
  task_id: z.number().int().positive().nullable().optional(),
  seconds: z.number().int().positive(),
  started_at: z.string().optional(),
  created_at: z.string().optional(),
});

const importAutomationSchema = automationCreateSchema.extend({
  last_run_at: z.string().nullable().optional(),
  last_output: z.string().nullable().optional(),
});

const importGoalSchema = goalCreateSchema.extend({ synced_at: z.string().nullable().optional() });

const importResearchSchema = researchCreateSchema;

const importResourceSchema = resourceCreateSchema;

const importPromptSchema = z.object({
  title: requiredString("提示词标题不能为空"),
  prompt: requiredString("提示词内容不能为空"),
  category: z.string().optional(),
  tags: z.string().optional(),
});

export const importSchema = z.object({
  mode: z.enum(["merge", "replace"], "导入模式不合法").default("merge"),
  data: z.object({
    bookmarks: z.array(importBookmarkSchema).max(5000).optional(),
    tasks: z.array(importTaskSchema).max(5000).optional(),
    notes: z.array(importNoteSchema).max(5000).optional(),
    projects: z.array(importProjectSchema).max(1000).optional(),
    prompts: z.array(importPromptSchema).max(1000).optional(),
    inbox: z.array(importInboxSchema).max(5000).optional(),
    focusSessions: z.array(importFocusSessionSchema).max(20000).optional(),
    automations: z.array(importAutomationSchema).max(200).optional(),
    goals: z.array(importGoalSchema).max(500).optional(),
    research: z.array(importResearchSchema).max(2000).optional(),
    resources: z.array(importResourceSchema).max(1000).optional(),
    settings: z.record(z.string(), z.string()).optional(),
  }),
});

export type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** 校验请求体；失败时只返回第一条错误信息 */
export function parseBody<T>(schema: z.ZodType<T>, body: unknown): ParseResult<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    return { ok: false, error: result.error.issues[0]?.message || "请求参数不合法" };
  }
  return { ok: true, data: result.data };
}

/** 校验查询参数里的数字 ID（如 DELETE /api/tasks?id=1） */
export function parseIdParam(raw: string | null): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}
