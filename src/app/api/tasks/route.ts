import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.tasks.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    if (!data.title) return apiError("任务标题不能为空");
    return apiSuccess(dbService.tasks.create(data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, ...rest } = await req.json();
    if (!id) return apiError("缺少任务 ID");
    return apiSuccess(dbService.tasks.update(id, rest));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少任务 ID");
    dbService.tasks.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
