import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { killListeningProcess, listListeningPorts } from "@/lib/ports";
import { parseBody, portKillSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/system/ports —— 扫描本机监听端口，并把命中的工程标出来 */
export async function GET() {
  try {
    const ports = await listListeningPorts(dbService.projects.getAll());
    return apiSuccess(ports);
  } catch (error) {
    const message = getErrorMessage(error);
    const friendly = /ENOENT/.test(message) ? "未找到 lsof 命令，无法扫描端口" : message;
    return apiError(friendly, 500);
  }
}

/** POST /api/system/ports —— { pid } 终止监听进程，释放端口 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(portKillSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    await killListeningProcess(parsed.data.pid);
    return apiSuccess({ killed: true, pid: parsed.data.pid });
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
