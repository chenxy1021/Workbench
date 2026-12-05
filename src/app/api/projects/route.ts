import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { expandHomePath } from "@/lib/git";
import {
  parseBody,
  parseIdParam,
  projectCreateSchema,
  projectUpdateSchema,
} from "@/lib/validation";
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
    const parsed = parseBody(projectUpdateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const { id, ...rest } = parsed.data;
    if (Object.keys(rest).length === 0) {
      dbService.projects.touch(id);
      return apiSuccess({ updated: true });
    }
    return apiSuccess(dbService.projects.update(id, rest));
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
