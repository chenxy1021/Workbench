import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import {
  bookmarkCreateSchema,
  bookmarkUpdateSchema,
  parseBody,
  parseIdParam,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.bookmarks.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = parseBody(bookmarkCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const created = dbService.bookmarks.create(parsed.data);
    return apiSuccess(created);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = parseBody(bookmarkUpdateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const { id, action, title, url, icon, category } = parsed.data;
    const updated =
      action === "click"
        ? dbService.bookmarks.click(id)
        : dbService.bookmarks.update(id, { title, url, icon, category });
    return apiSuccess(updated);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的书签 ID");
    dbService.bookmarks.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
