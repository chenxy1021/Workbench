import { dbService, apiSuccess, apiError } from "@/lib/db";
import fs from "fs";
import os from "os";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const projects = dbService.projects.getAll().map((proj) => {
      const expandedPath = proj.path.startsWith("~") ? proj.path.replace(/^~/, os.homedir()) : proj.path;
      return { ...proj, exists: fs.existsSync(expandedPath) };
    });
    return apiSuccess(projects);
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    if (!data.name || !data.path) return apiError("项目名称与路径不能为空");
    return apiSuccess(dbService.projects.create(data));
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) return apiError("缺少项目 ID");
    dbService.projects.touch(id);
    return apiSuccess({ updated: true });
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return apiError("缺少项目 ID");
    dbService.projects.delete(Number(id));
    return apiSuccess({ deleted: true });
  } catch (e: any) {
    return apiError(e.message, 500);
  }
}
