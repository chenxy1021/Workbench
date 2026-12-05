import fs from "node:fs";
import { dbService } from "@/lib/db";
import { listAutomationsWithHealth } from "@/lib/automations";
import { expandHomePath } from "@/lib/git";
import { WorkbenchClient } from "@/components/WorkbenchClient";
import { Project, WorkbenchInitialData } from "@/types/workbench";

// 首屏直接从同进程的 SQLite 读取，避免挂载后再请求一遍接口导致的空白帧
export const dynamic = "force-dynamic";

export default async function Home() {
  const projects: Project[] = dbService.projects.getAll().map((project) => ({
    ...project,
    exists: fs.existsSync(expandHomePath(project.path)),
  }));
  // 首屏就带上探针结果，避免今日提醒条与 Dock 徽标先空一拍
  const automations = await listAutomationsWithHealth(dbService.automations.getAll());

  const initialData: WorkbenchInitialData = {
    bookmarks: dbService.bookmarks.getAll(),
    tasks: dbService.tasks.getAll(),
    notes: dbService.notes.getAll(),
    projects,
    prompts: dbService.prompts.getAll(),
    automations,
    goals: dbService.goals.getAll(),
    research: dbService.research.getAll(),
    resources: dbService.resources.getAll(),
  };

  return <WorkbenchClient initialData={initialData} />;
}
