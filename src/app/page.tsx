import fs from "node:fs";
import { dbService } from "@/lib/db";
import { expandHomePath } from "@/lib/git";
import { WorkbenchClient } from "@/components/WorkbenchClient";
import { Project, WorkbenchInitialData } from "@/types/workbench";

// 首屏直接从同进程的 SQLite 读取，避免挂载后再请求一遍接口导致的空白帧
export const dynamic = "force-dynamic";

export default function Home() {
  const projects: Project[] = dbService.projects.getAll().map((project) => ({
    ...project,
    exists: fs.existsSync(expandHomePath(project.path)),
  }));

  const initialData: WorkbenchInitialData = {
    bookmarks: dbService.bookmarks.getAll(),
    tasks: dbService.tasks.getAll(),
    notes: dbService.notes.getAll(),
    projects,
    prompts: dbService.prompts.getAll(),
  };

  return <WorkbenchClient initialData={initialData} />;
}
