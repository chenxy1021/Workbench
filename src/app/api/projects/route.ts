import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { expandHomePath } from "@/lib/git";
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
    const data = await req.json();
    if (!data.name || !data.path) return apiError("项目名称与路径不能为空");
    return apiSuccess(dbService.projects.create(data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) return apiError("缺少项目 ID");
    dbService.projects.touch(id);
    return apiSuccess({ updated: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少项目 ID");
    dbService.projects.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
