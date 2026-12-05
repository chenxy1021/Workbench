import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { detectInboxKind } from "@/lib/inbox";
import { inboxCreateSchema, parseBody, parseIdParam } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/inbox —— 收件箱列表 */
export async function GET() {
  try {
    return apiSuccess(dbService.inbox.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

/** POST /api/inbox —— { content } 自动识别类型后收拢 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(inboxCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const content = parsed.data.content.trim();
    return apiSuccess(dbService.inbox.create(content, detectInboxKind(content)));
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}

/** DELETE /api/inbox?id=1 —— 丢弃条目 */
export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的条目 ID");
    dbService.inbox.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
