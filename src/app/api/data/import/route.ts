import { apiError, apiSuccess, getErrorMessage } from "@/lib/db";
import { importData } from "@/lib/backup";
import { importSchema, parseBody } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/data/import —— 从导出的 JSON 恢复数据；mode=merge|replace */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(importSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const result = importData(parsed.data.mode, parsed.data.data);
    return apiSuccess(result);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
