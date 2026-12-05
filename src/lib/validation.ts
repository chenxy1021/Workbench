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
});

export const taskUpdateSchema = z.object({
  id: idSchema,
  title: requiredString("任务标题不能为空").optional(),
  description: z.string().optional(),
  status: z.enum(TASK_STATUSES, "任务状态不合法").optional(),
  priority: z.enum(TASK_PRIORITIES, "优先级不合法").optional(),
  tags: z.string().optional(),
  due_date: z.string().nullable().optional(),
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
});

export const projectTouchSchema = z.object({
  id: idSchema,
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
  title: requiredString("任务标题不能为空"),
  description: z.string().optional(),
  status: z.enum(TASK_STATUSES, "任务状态不合法").optional(),
  priority: z.enum(TASK_PRIORITIES, "优先级不合法").optional(),
  tags: z.string().optional(),
  due_date: z.string().nullable().optional(),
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
  name: requiredString("项目名称不能为空"),
  path: requiredString("项目路径不能为空"),
  description: z.string().optional(),
  category: z.string().optional(),
  ide: z.string().optional(),
});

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
