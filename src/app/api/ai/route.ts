import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { collectGitContext } from "@/lib/git";
import {
  AI_PROMPTS,
  chatCompletion,
  parseBreakdown,
  resolveAIConfig,
} from "@/lib/ai";
import { aiRunSchema, parseBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/ai
 * - action=breakdown：一句话拆成多条 Kanban 任务
 * - action=note：解释 / 注释 / 转换代码
 * - action=commit：根据工程未提交 diff 生成 commit message
 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(aiRunSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const config = resolveAIConfig(dbService.settings.getAll());
    const body = parsed.data;

    if (body.action === "breakdown") {
      const raw = await chatCompletion(config, AI_PROMPTS.breakdown, body.input);
      return apiSuccess({ tasks: parseBreakdown(raw) });
    }

    if (body.action === "note") {
      if (body.noteAction === "convert" && !body.language) {
        return apiError("请选择目标语言");
      }
      const system =
        body.noteAction === "explain"
          ? AI_PROMPTS.explain
          : body.noteAction === "comment"
            ? AI_PROMPTS.comment
            : AI_PROMPTS.convert(body.language ?? "");
      const text = await chatCompletion(config, system, body.content);
      return apiSuccess({ text });
    }

    const project = dbService.projects.getAll().find((item) => item.id === body.projectId);
    if (!project) return apiError("项目不存在", 404);
    const context = await collectGitContext(project.path);
    if (!context || !context.diff.trim()) {
      return apiError("该项目当前没有未提交的变更");
    }
    const prompt = [
      `工程：${project.name}`,
      `分支：${context.branch || "未知"}`,
      "",
      "```diff",
      context.diff,
      "```",
    ].join("\n");
    const text = await chatCompletion(config, AI_PROMPTS.commit, prompt);
    return apiSuccess({ text });
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
