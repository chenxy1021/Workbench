import fs from "node:fs";
import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { expandHomePath, readProjectProgress } from "@/lib/git";
import { parseIdParam } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * 项目最近进展。按项目逐个读取 Git / 目录 / 任务回退；
 * 全部只读，单个项目失败不影响其它项目。
 */
export async function GET(req: Request) {
  try {
    const rawId = new URL(req.url).searchParams.get("id");
    const id = parseIdParam(rawId);
    if (rawId && id === null) return apiError("缺少或非法的项目 ID");

    const projects = dbService.projects.getAll();
    const selected = id === null ? projects : projects.filter((project) => project.id === id);
    const tasks = dbService.tasks.getAll();

    const progress = await Promise.all(
      selected.map((project) =>
        readProjectProgress(
          { ...project, exists: fs.existsSync(expandHomePath(project.path)) },
          tasks
        ).catch((error) => ({
          projectId: project.id,
          source: "none" as const,
          summary: "进展读取失败",
          error: getErrorMessage(error),
        }))
      )
    );

    return apiSuccess(progress);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
