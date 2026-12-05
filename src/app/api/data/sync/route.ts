import { apiError, apiSuccess, getErrorMessage } from "@/lib/db";
import { syncBackupToGit } from "@/lib/backup-sync";
import { backupSyncSchema, parseBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/data/sync —— { repoPath } 导出 JSON 到本地 Git 仓库并提交推送 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(backupSyncSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const result = await syncBackupToGit(parsed.data.repoPath);
    return apiSuccess(result);
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
