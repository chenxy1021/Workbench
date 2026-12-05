import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.notes.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    if (!data.title) return apiError("笔记标题不能为空");
    return apiSuccess(dbService.notes.create(data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, ...rest } = await req.json();
    if (!id) return apiError("缺少笔记 ID");
    return apiSuccess(dbService.notes.update(id, rest));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少笔记 ID");
    dbService.notes.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
