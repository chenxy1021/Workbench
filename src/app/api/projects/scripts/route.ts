import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { readProjectScripts, runProjectScript } from "@/lib/project-scripts";
import { parseBody, parseIdParam, projectScriptRunSchema } from "@/lib/validation";
import { ProjectScriptsPayload } from "@/types/workbench";

export const dynamic = "force-dynamic";

/**
 * GET /api/projects/scripts        —— 所有工程的脚本（一次拉完，避免每个卡片各发请求）
 * GET /api/projects/scripts?id=123 —— 单个工程
 */
export async function GET(req: Request) {
  try {
    const rawId = new URL(req.url).searchParams.get("id");
    const id = parseIdParam(rawId);
    if (rawId !== null && id === null) return apiError("无效的项目 ID", 400);

    const projects = dbService.projects.getAll();
    const targets = id === null ? projects : projects.filter((project) => project.id === id);
    if (id !== null && targets.length === 0) return apiError("项目不存在", 404);

    const payloads: ProjectScriptsPayload[] = await Promise.all(
      targets.map(async (project) => {
        try {
          return {
            projectId: project.id,
            name: project.name,
            scripts: await readProjectScripts(project.path),
          };
        } catch {
          // 路径不存在或文件不可读时只回空脚本，不影响其它工程
          return { projectId: project.id, name: project.name, scripts: [] };
        }
      })
    );

    return apiSuccess(payloads);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

/** POST /api/projects/scripts —— { id, script } 在 Terminal 中启动脚本 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(projectScriptRunSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const project = dbService.projects.getAll().find((item) => item.id === parsed.data.id);
    if (!project) return apiError("项目不存在", 404);

    const command = await runProjectScript(project.path, parsed.data.script);
    return apiSuccess({ started: true, command });
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
