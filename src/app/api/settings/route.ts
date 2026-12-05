import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { parseBody, settingPutSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.settings.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = parseBody(settingPutSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    dbService.settings.set(parsed.data.key, parsed.data.value);
    return apiSuccess({ updated: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
