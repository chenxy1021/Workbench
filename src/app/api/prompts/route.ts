import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.prompts.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const { title, prompt, category, tags } = await req.json();
    if (!title || !prompt) return apiError("标题与提示词不能为空");
    return apiSuccess(dbService.prompts.create({ title, prompt, category, tags }));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少提示词 ID");
    dbService.prompts.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
