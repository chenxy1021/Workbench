import { dbService, getDb } from "./db";
import { looksLikeSecret } from "./validation";
import {
  ExportData,
  ImportPayload,
  ImportResult,
} from "@/types/workbench";

/** settings 里可能混入密钥类配置，导出前统一剥离 */
const SENSITIVE_SETTING_KEY = /(key|token|secret|password|passwd|credential|auth)/i;

export function safeSettings(settings: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(settings).filter(
      ([key, value]) => !SENSITIVE_SETTING_KEY.test(key) && !looksLikeSecret(value)
    )
  );
}

export function collectExportData(): ExportData {
  return {
    bookmarks: dbService.bookmarks.getAll(),
    tasks: dbService.tasks.getAll(),
    notes: dbService.notes.getAll(),
    projects: dbService.projects.getAll(),
    prompts: dbService.prompts.getAll(),
    inbox: dbService.inbox.getAll(),
    focusSessions: dbService.focus.sessions(),
    automations: dbService.automations.getAll(),
    goals: dbService.goals.getAll(),
    research: dbService.research.getAll(),
    resources: dbService.resources.getAll(),
    settings: safeSettings(dbService.settings.getAll()),
  };
}

/** 导入数据：merge 追加，replace 先清空再写入；整个过程在一个事务里 */
export function importData(mode: "merge" | "replace", payload: ImportPayload): ImportResult {
  const db = getDb();
  const result: ImportResult = {
    bookmarks: 0,
    tasks: 0,
    notes: 0,
    projects: 0,
    prompts: 0,
    inbox: 0,
    focusSessions: 0,
    automations: 0,
    goals: 0,
    research: 0,
    resources: 0,
    settings: 0,
  };

  const run = db.transaction(() => {
    if (mode === "replace") {
      db.exec(`
        DELETE FROM focus_sessions;
        DELETE FROM inbox_items;
        DELETE FROM automations;
        DELETE FROM goals;
        DELETE FROM research_items;
        DELETE FROM resources;
        DELETE FROM tasks;
        DELETE FROM notes;
        DELETE FROM bookmarks;
        DELETE FROM projects;
        DELETE FROM ai_prompts;
      `);
    }

    // 工程先写入，任务才能引用 project_id
    const insertProjectWithId = db.prepare(
      "INSERT INTO projects (id, name, path, description, category, ide, status, next_step, kind, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))"
    );
    const insertProject = db.prepare(
      "INSERT INTO projects (name, path, description, category, ide, status, next_step, kind, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))"
    );
    for (const item of payload.projects ?? []) {
      const values = [
        item.name,
        item.path,
        item.description || "",
        item.category || "Frontend",
        item.ide || "Cursor",
        item.status || "active",
        item.next_step || "",
        item.kind || "code",
        item.updated_at || null,
      ];
      if (mode === "replace" && item.id) insertProjectWithId.run(item.id, ...values);
      else insertProject.run(...values);
      result.projects += 1;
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

    const insertTaskWithId = db.prepare(
      `INSERT INTO tasks
        (id, title, description, status, priority, tags, due_date, project_id, pinned_date, completed_at, focus_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertTask = db.prepare(
      `INSERT INTO tasks
        (title, description, status, priority, tags, due_date, project_id, pinned_date, completed_at, focus_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of payload.tasks ?? []) {
      const status = item.status || "todo";
      const values = [
        item.title,
        item.description || "",
        status,
        item.priority || "medium",
        item.tags || "",
        item.due_date || null,
        item.project_id ?? null,
        item.pinned_date ?? null,
        item.completed_at ?? (status === "done" ? new Date().toISOString() : null),
        item.focus_seconds ?? 0,
      ];
      if (mode === "replace" && item.id) insertTaskWithId.run(item.id, ...values);
      else insertTask.run(...values);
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

    const insertPrompt = db.prepare(
      "INSERT INTO ai_prompts (title, prompt, category, tags) VALUES (?, ?, ?, ?)"
    );
    for (const item of payload.prompts ?? []) {
      insertPrompt.run(item.title, item.prompt, item.category || "开发", item.tags || "");
      result.prompts += 1;
    }

    const insertInbox = db.prepare(
      "INSERT INTO inbox_items (content, kind, created_at) VALUES (?, ?, COALESCE(?, CURRENT_TIMESTAMP))"
    );
    for (const item of payload.inbox ?? []) {
      insertInbox.run(item.content, item.kind || "text", item.created_at || null);
      result.inbox += 1;
    }

    const insertFocus = db.prepare(
      "INSERT INTO focus_sessions (task_id, seconds, started_at, created_at) VALUES (?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))"
    );
    for (const item of payload.focusSessions ?? []) {
      insertFocus.run(
        item.task_id ?? null,
        item.seconds,
        item.started_at || null,
        item.created_at || null
      );
      result.focusSessions += 1;
    }

    const insertAutomation = db.prepare(
      `INSERT INTO automations
        (name, description, cadence_minutes, probe, target, on_demand, enabled, last_run_at, last_output)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of payload.automations ?? []) {
      insertAutomation.run(
        item.name,
        item.description || "",
        item.cadence_minutes ?? 1440,
        item.probe || "heartbeat_file",
        item.target || "",
        item.on_demand ?? 0,
        item.enabled ?? 1,
        item.last_run_at || null,
        item.last_output || null
      );
      result.automations += 1;
    }

    const insertGoal = db.prepare(
      `INSERT INTO goals (title, current_value, target_value, unit, deadline, source, synced_at, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of payload.goals ?? []) {
      insertGoal.run(
        item.title,
        item.current_value ?? null,
        item.target_value,
        item.unit || "",
        item.deadline || null,
        item.source || "导入",
        item.synced_at || null,
        item.project_id ?? null
      );
      result.goals += 1;
    }

    const insertResearch = db.prepare(
      "INSERT INTO research_items (question, source_url, conclusion, verdict) VALUES (?, ?, ?, ?)"
    );
    for (const item of payload.research ?? []) {
      insertResearch.run(
        item.question,
        item.source_url || "",
        item.conclusion || "",
        item.verdict || "pending"
      );
      result.research += 1;
    }

    const insertResource = db.prepare(
      `INSERT INTO resources
        (name, type, purpose, status, credential_location, expires_at, open_url, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of payload.resources ?? []) {
      insertResource.run(
        item.name,
        item.type || "other",
        item.purpose || "",
        item.status || "unknown",
        item.credential_location || "",
        item.expires_at || null,
        item.open_url || null,
        item.project_id ?? null
      );
      result.resources += 1;
    }

    const upsertSetting = db.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
    );
    const settings = safeSettings(payload.settings ?? {});
    for (const [key, value] of Object.entries(settings)) {
      upsertSetting.run(key, value);
      result.settings += 1;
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
    lines.push(
      `- **${project.name}** · ${project.status} · ${project.category || "通用"} · \`${project.path}\``
    );
    if (project.description) lines.push(`  - ${project.description}`);
    if (project.next_step) lines.push(`  - 下一步：${project.next_step}`);
  }
  lines.push("");

  lines.push("## 自动化", "");
  for (const item of data.automations) {
    lines.push(
      `- **${item.name}** · ${item.on_demand ? "按需" : `每 ${item.cadence_minutes} 分钟`} · 上次 ${item.last_run_at || "从未"}`
    );
    if (item.last_output) lines.push(`  - ${item.last_output.replace(/\n/g, " ")}`);
  }
  lines.push("");

  lines.push("## 数字目标", "");
  for (const goal of data.goals) {
    const current = goal.current_value == null ? "待确认" : `${goal.current_value}${goal.unit}`;
    lines.push(
      `- **${goal.title}** · ${current} / ${goal.target_value}${goal.unit} · 来源 ${goal.source}`
    );
    if (goal.deadline) lines.push(`  - 截止：${goal.deadline}`);
  }
  lines.push("");

  lines.push("## 调研", "");
  for (const item of data.research) {
    lines.push(`- **${item.question}** · ${item.verdict}`);
    if (item.source_url) lines.push(`  - 来源：${item.source_url}`);
    if (item.conclusion) lines.push(`  - 结论：${item.conclusion.replace(/\n/g, " ")}`);
  }
  lines.push("");

  lines.push("## 资源（仅凭证位置，无密钥原文）", "");
  for (const item of data.resources) {
    lines.push(
      `- **${item.name}** · ${item.type} · ${item.status} · 凭证位置：${item.credential_location || "未记录"}`
    );
    if (item.expires_at) lines.push(`  - 到期：${item.expires_at}`);
  }
  lines.push("");

  lines.push("## AI 提示词模板", "");
  for (const prompt of data.prompts) {
    lines.push(`### ${prompt.title}`, "", `分类：${prompt.category || "开发"}`, "", fence(prompt.prompt, "text"), "");
  }

  return lines.join("\n");
}
