import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { focusRecordSchema, parseBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/focus?days=84 —— 每日专注时长与完成任务数 */
export async function GET(req: Request) {
  try {
    const raw = new URL(req.url).searchParams.get("days");
    const days = raw === null ? 84 : Number(raw);
    if (!Number.isInteger(days) || days <= 0 || days > 366) {
      return apiError("天数不合法", 400);
    }
    return apiSuccess(dbService.focus.stats(days));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

/** POST /api/focus —— { taskId, seconds } 记录一次专注 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(focusRecordSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    dbService.focus.record(parsed.data.taskId ?? null, parsed.data.seconds);
    return apiSuccess({ recorded: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
