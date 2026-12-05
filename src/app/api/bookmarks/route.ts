import { dbService, apiSuccess, apiError } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.bookmarks.getAll());
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function POST(req: Request) {
  try {
    const { title, url, icon, category } = await req.json();
    if (!title || !url) return apiError("标题与网址不能为空");
    const created = dbService.bookmarks.create({ title, url, icon, category });
    return apiSuccess(created);
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, action, title, url, icon, category } = await req.json();
    if (!id) return apiError("缺少书签 ID");
    const updated = action === "click" 
      ? dbService.bookmarks.click(id) 
      : dbService.bookmarks.update(id, { title, url, icon, category });
    return apiSuccess(updated);
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少书签 ID");
    dbService.bookmarks.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}
