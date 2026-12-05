import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { expandHomePath } from "@/lib/git";
import { parseBody, parseIdParam, projectCreateSchema, projectTouchSchema } from "@/lib/validation";
import fs from "node:fs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const projects = dbService.projects.getAll().map((proj) => {
      const expandedPath = expandHomePath(proj.path);
      return { ...proj, exists: fs.existsSync(expandedPath) };
    });
    return apiSuccess(projects);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = parseBody(projectCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    return apiSuccess(dbService.projects.create(parsed.data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = parseBody(projectTouchSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    dbService.projects.touch(parsed.data.id);
    return apiSuccess({ updated: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的项目 ID");
    dbService.projects.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
