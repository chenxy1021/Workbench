import { apiError, apiSuccess, getErrorMessage } from "@/lib/db";
import { scanAgentClis } from "@/lib/agent-cli";

export const dynamic = "force-dynamic";

/** GET /api/system/agents —— 扫描本机 Agent CLI 的安装 / 可执行 / 配置状态 */
export async function GET() {
  try {
    return apiSuccess(await scanAgentClis());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
