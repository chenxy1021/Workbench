import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { inspectGitRepo } from "@/lib/git";
import { ProjectGitStatus } from "@/types/workbench";

export const dynamic = "force-dynamic";

/**
 * GET /api/projects/git           —— 批量返回所有已录入工程的 Git 状态
 * GET /api/projects/git?id=123    —— 只刷新单个工程
 */
export async function GET(req: Request) {
  try {
    const idParam = new URL(req.url).searchParams.get("id");
    const projects = dbService.projects.getAll();

    let targets = projects;
    if (idParam !== null) {
      const id = Number(idParam);
      if (!Number.isInteger(id) || id <= 0) return apiError("无效的项目 ID", 400);
      targets = projects.filter((project) => project.id === id);
      if (targets.length === 0) return apiError("项目不存在", 404);
    }

    const statuses: ProjectGitStatus[] = await Promise.all(
      targets.map(async (project) => ({
        projectId: project.id,
        status: await inspectGitRepo(project.path),
      }))
    );

    return apiSuccess(statuses);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
