import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { convertInboxItem } from "@/lib/inbox";
import { inboxConvertSchema, parseBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/inbox/convert —— { id, target } 转为书签 / 笔记 / 任务 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(inboxConvertSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const item = dbService.inbox.get(parsed.data.id);
    if (!item) return apiError("收件箱条目不存在", 404);

    return apiSuccess(convertInboxItem(item, parsed.data.target));
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
