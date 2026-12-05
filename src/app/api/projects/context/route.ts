import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { collectGitContext } from "@/lib/git";
import { parseIdParam } from "@/lib/validation";
import { ProjectContextPayload } from "@/types/workbench";

export const dynamic = "force-dynamic";

/** GET /api/projects/context?id=123 —— 打包工程上下文（分支 / 提交 / 目录 / diff） */
export async function GET(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的项目 ID");

    const project = dbService.projects.getAll().find((item) => item.id === id);
    if (!project) return apiError("项目不存在", 404);

    const context = await collectGitContext(project.path);
    if (!context) return apiError("无法读取该项目的 Git 上下文", 400);

    const text = [
      `# 工程上下文：${project.name}`,
      `- 路径：${project.path}`,
      `- 分支：${context.branch || "未知"}`,
      "",
      "## 最近提交",
      context.recentCommits || "（无）",
      "",
      "## 目录结构（顶层）",
      context.tree || "（无）",
      "",
      "## 暂存 / 未提交变更",
      "```diff",
      context.diff || "（工作区干净）",
      "```",
    ].join("\n");

    const payload: ProjectContextPayload = {
      projectId: project.id,
      name: project.name,
      path: project.path,
      branch: context.branch || undefined,
      stagedDiff: context.diff,
      recentCommits: context.recentCommits,
      tree: context.tree,
      text,
    };
    return apiSuccess(payload);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
