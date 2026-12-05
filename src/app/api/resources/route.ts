import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import {
  parseBody,
  parseIdParam,
  resourceCreateSchema,
  resourceUpdateSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(dbService.resources.getAll());
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = parseBody(resourceCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    return apiSuccess(dbService.resources.create(parsed.data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = parseBody(resourceUpdateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const { id, ...rest } = parsed.data;
    return apiSuccess(dbService.resources.update(id, rest));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的资源 ID");
    dbService.resources.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
