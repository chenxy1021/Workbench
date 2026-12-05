import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";

export const dynamic = "force-dynamic";

/** GET /api/search?q=关键词 —— 书签 / 笔记的全文检索 */
export async function GET(req: Request) {
  try {
    const q = (new URL(req.url).searchParams.get("q") || "").slice(0, 120);
    return apiSuccess(dbService.search.query(q));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
