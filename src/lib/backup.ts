import { dbService, getDb } from "./db";
import { ExportData, TaskPriority, TaskStatus } from "@/types/workbench";

export interface ImportPayload {
  bookmarks?: Array<{
    title: string;
    url: string;
    icon?: string;
    category?: string;
    sort_order?: number;
    clicks?: number;
  }>;
  tasks?: Array<{
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    tags?: string;
    due_date?: string | null;
  }>;
  notes?: Array<{
    title: string;
    content?: string;
    category?: string;
    is_snippet?: number;
    language?: string;
    is_pinned?: number;
  }>;
  projects?: Array<{
    name: string;
    path: string;
    description?: string;
    category?: string;
    ide?: string;
  }>;
  prompts?: Array<{
    title: string;
    prompt: string;
    category?: string;
    tags?: string;
  }>;
}

export function collectExportData(): ExportData {
  return {
    bookmarks: dbService.bookmarks.getAll(),
    tasks: dbService.tasks.getAll(),
    notes: dbService.notes.getAll(),
    projects: dbService.projects.getAll(),
    prompts: dbService.prompts.getAll(),
  };
}

export interface ImportResult {
  bookmarks: number;
  tasks: number;
  notes: number;
  projects: number;
  prompts: number;
}

/** 导入数据：merge 追加，replace 先清空再写入；整个过程在一个事务里 */
export function importData(mode: "merge" | "replace", payload: ImportPayload): ImportResult {
  const db = getDb();
  const result: ImportResult = { bookmarks: 0, tasks: 0, notes: 0, projects: 0, prompts: 0 };

  const run = db.transaction(() => {
    if (mode === "replace") {
      db.exec(`
        DELETE FROM bookmarks;
        DELETE FROM tasks;
        DELETE FROM notes;
        DELETE FROM projects;
        DELETE FROM ai_prompts;
      `);
    }

    const insertBookmark = db.prepare(
      "INSERT INTO bookmarks (title, url, icon, category, sort_order, clicks) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const item of payload.bookmarks ?? []) {
      insertBookmark.run(
        item.title,
        item.url,
        item.icon || "globe",
        item.category || "常用",
        item.sort_order ?? 0,
        item.clicks ?? 0
      );
      result.bookmarks += 1;
    }

    const insertTask = db.prepare(
      "INSERT INTO tasks (title, description, status, priority, tags, due_date) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const item of payload.tasks ?? []) {
      insertTask.run(
        item.title,
        item.description || "",
        item.status || "todo",
        item.priority || "medium",
        item.tags || "",
        item.due_date || null
      );
      result.tasks += 1;
    }

    const insertNote = db.prepare(
      "INSERT INTO notes (title, content, category, is_snippet, language, is_pinned) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const item of payload.notes ?? []) {
      insertNote.run(
        item.title,
        item.content || "",
        item.category || "速记",
        item.is_snippet ?? 0,
        item.language || "markdown",
        item.is_pinned ?? 0
      );
      result.notes += 1;
    }

    const insertProject = db.prepare(
      "INSERT INTO projects (name, path, description, category, ide) VALUES (?, ?, ?, ?, ?)"
    );
    for (const item of payload.projects ?? []) {
      insertProject.run(
        item.name,
        item.path,
        item.description || "",
        item.category || "Frontend",
        item.ide || "Cursor"
      );
      result.projects += 1;
    }

    const insertPrompt = db.prepare(
      "INSERT INTO ai_prompts (title, prompt, category, tags) VALUES (?, ?, ?, ?)"
    );
    for (const item of payload.prompts ?? []) {
      insertPrompt.run(item.title, item.prompt, item.category || "开发", item.tags || "");
      result.prompts += 1;
    }
  });

  run();
  return result;
}

function fence(content: string, lang = ""): string {
  return `\`\`\`${lang}\n${content}\n\`\`\``;
}

/** 导出为适合阅读 / 备份的 Markdown 文档 */
export function toMarkdown(data: ExportData): string {
  const lines: string[] = ["# Workbench 数据导出", `> 导出于 ${new Date().toISOString()}`, ""];

  lines.push("## 待办任务", "");
  for (const task of data.tasks) {
    lines.push(`- [${task.status === "done" ? "x" : " "}] **${task.title}** · ${task.status} · ${task.priority}`);
    if (task.tags) lines.push(`  - 标签：${task.tags}`);
    if (task.due_date) lines.push(`  - 截止：${task.due_date}`);
    if (task.description) lines.push(`  - ${task.description.replace(/\n/g, " ")}`);
  }
  lines.push("");

  lines.push("## 书签", "");
  for (const bm of data.bookmarks) {
    lines.push(`- [${bm.title}](${bm.url}) · ${bm.category || "常用"} · ${bm.clicks} 次`);
  }
  lines.push("");

  lines.push("## 速记与代码片段", "");
  for (const note of data.notes) {
    lines.push(`### ${note.title}${note.is_pinned === 1 ? " 📌" : ""}`, "");
    lines.push(`分类：${note.category}${note.is_snippet === 1 ? ` · 语言：${note.language}` : ""}`, "");
    lines.push(note.is_snippet === 1 ? fence(note.content, note.language) : note.content, "");
  }

  lines.push("## 本地工程", "");
  for (const project of data.projects) {
    lines.push(`- **${project.name}** · ${project.category || "通用"} · \`${project.path}\``);
    if (project.description) lines.push(`  - ${project.description}`);
  }
  lines.push("");

  lines.push("## AI 提示词模板", "");
  for (const prompt of data.prompts) {
    lines.push(`### ${prompt.title}`, "", `分类：${prompt.category || "开发"}`, "", fence(prompt.prompt, "text"), "");
  }

  return lines.join("\n");
}
