import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MulticaTask, MulticaTasksResult } from "@/types/workbench";

const execFileAsync = promisify(execFile);

const DONE_STATUSES = new Set(["done", "completed", "cancelled", "canceled"]);

interface RawIssue {
  id?: unknown;
  identifier?: unknown;
  title?: unknown;
  status?: unknown;
  status_category?: unknown;
  priority?: unknown;
  updated_at?: unknown;
  description?: unknown;
  metadata?: unknown;
}

/** 从任务描述 / metadata 中提取工作目录（只读展示，不执行） */
export function extractWorkdir(issue: RawIssue): string | null {
  const metadata = issue.metadata;
  if (metadata && typeof metadata === "object") {
    for (const key of ["workdir", "working_directory", "workspace_path", "cwd"]) {
      const value = (metadata as Record<string, unknown>)[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }

  const description = typeof issue.description === "string" ? issue.description : "";
  const matched = description.match(
    /(?:工作目录|工作区|workspace|workdir|cwd)\s*[:：]?\s*`([^`\n]+)`/i
  );
  return matched?.[1]?.trim() || null;
}

/** 只读调用本机 multica CLI；不使用 shell，参数固定 */
export async function listMulticaTasks(limit = 100): Promise<MulticaTasksResult> {
  const cli = process.env.MULTICA_CLI_PATH || "multica";
  try {
    const { stdout } = await execFileAsync(
      cli,
      ["issue", "list", "--output", "json", "--limit", String(Math.min(Math.max(limit, 1), 100))],
      { timeout: 8000, maxBuffer: 1024 * 1024, windowsHide: true }
    );
    const parsed = JSON.parse(stdout) as { issues?: RawIssue[] };
    const tasks: MulticaTask[] = (parsed.issues ?? []).map((issue) => ({
      id: String(issue.id ?? ""),
      identifier: String(issue.identifier ?? issue.id ?? ""),
      title: String(issue.title ?? "未命名任务"),
      status: String(issue.status ?? ""),
      statusCategory: String(issue.status_category ?? issue.status ?? ""),
      priority: String(issue.priority ?? "none"),
      updatedAt: String(issue.updated_at ?? ""),
      workdir: extractWorkdir(issue),
    }));

    const isDone = (task: MulticaTask) =>
      DONE_STATUSES.has(task.statusCategory.toLowerCase()) ||
      DONE_STATUSES.has(task.status.toLowerCase());

    return {
      available: true,
      activeCount: tasks.filter((task) => !isDone(task)).length,
      completedCount: tasks.filter(isDone).length,
      tasks: tasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
  } catch (error) {
    return {
      available: false,
      error:
        error instanceof Error
          ? `无法读取 Multica 任务：${error.message}`
          : "无法读取 Multica 任务",
      activeCount: 0,
      completedCount: 0,
      tasks: [],
    };
  }
}
