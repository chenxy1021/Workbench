import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { goalCreateSchema, goalUpdateSchema, parseBody, parseIdParam } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.goals.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = parseBody(goalCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    return apiSuccess(dbService.goals.create(parsed.data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = parseBody(goalUpdateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const { id, ...rest } = parsed.data;
    if (rest.current_value !== undefined) {
      // 显式更新数据时同步记录同步时间；清空为 NULL 表示「待确认」
      rest.synced_at = rest.current_value === null ? null : new Date().toISOString();
    }
    return apiSuccess(dbService.goals.update(id, rest));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的目标 ID");
    dbService.goals.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
