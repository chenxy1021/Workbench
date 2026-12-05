#!/usr/bin/env node
/**
 * 把 data/real-workspace.json（gitignored，绝不要提交）一次性导入本地 SQLite。
 *
 * - 运行前要求数据库已经由 Workbench 启动过一次（schema v5）。
 * - 自动把当前库备份到 data/backups/pre-v2.1-<timestamp>.sqlite。
 * - 全部写入在单个事务里，出错整体回滚，不会留下半套数据。
 * - 拒绝任何疑似密钥原文（零密钥规则）。
 *
 * Usage:
 *   node scripts/import-real-data.mjs
 *   WORKBENCH_DB_PATH=/path/to/workbench.sqlite node scripts/import-real-data.mjs
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const DB_PATH = process.env.WORKBENCH_DB_PATH
  ? path.resolve(process.env.WORKBENCH_DB_PATH)
  : path.join(ROOT, "data", "workbench.sqlite");
const SOURCE = path.resolve(
  process.env.REAL_WORKSPACE_JSON || path.join(ROOT, "data", "real-workspace.json")
);
const BACKUP_DIR = path.join(path.dirname(DB_PATH), "backups");
const REQUIRED_VERSION = 5;

const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{16,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{10,}\./,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function isSecret(text) {
  return typeof text === "string" && SECRET_PATTERNS.some((pattern) => pattern.test(text));
}

function readJson(file) {
  if (!fs.existsSync(file)) {
    fail(
      `找不到 ${path.relative(ROOT, file)}。\n` +
        "请复制 data/real-workspace.example.json 为 data/real-workspace.json，" +
        "填入真实数据后重跑；该文件已被 .gitignore 忽略，不会进 Git。"
    );
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`解析 ${file} 失败：${error instanceof Error ? error.message : String(error)}`);
  }
}

function assertNoSecrets(payload) {
  const offenders = [];
  for (const resource of payload.resources ?? []) {
    if (isSecret(resource.credential_location) || isSecret(resource.open_url)) {
      offenders.push(`resources: ${resource.name ?? "(未命名)"}`);
    }
  }
  for (const automation of payload.automations ?? []) {
    if (isSecret(automation.target) || isSecret(automation.last_output)) {
      offenders.push(`automations: ${automation.name ?? "(未命名)"}`);
    }
  }
  for (const setting of Object.values(payload.settings ?? {})) {
    if (isSecret(setting)) offenders.push("settings: 疑似密钥");
  }
  if (offenders.length) {
    fail(
      "检测到疑似密钥原文，已拒绝导入。零密钥规则要求只记录凭证位置。\n" +
        offenders.map((item) => `  - ${item}`).join("\n")
    );
  }
}

const now = new Date();
const stamp = now
  .toISOString()
  .replace(/[:.]/g, "-")
  .replace("T", "_")
  .slice(0, 19);

async function main() {
  const payload = readJson(SOURCE);
  assertNoSecrets(payload);

  if (!fs.existsSync(DB_PATH)) {
    fail(
      `数据库不存在：${DB_PATH}\n先运行一次 pnpm dev 让 Workbench 建好 v5 结构，再导入。`
    );
  }

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  const version = db.pragma("user_version", { simple: true });
  if (version !== REQUIRED_VERSION) {
    db.close();
    fail(
      `数据库 schema 版本是 ${version}，需要 ${REQUIRED_VERSION}。\n` +
        "先启动一次 Workbench 完成 v5 迁移，再运行导入。"
    );
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const backupPath = path.join(BACKUP_DIR, `pre-v2.1-${stamp}.sqlite`);
  await db.backup(backupPath);
  console.log(`✔ 已备份当前数据库 → ${path.relative(ROOT, backupPath)}`);

  const counts = {};
  const run = db.transaction(() => {
    // 先清空，再按依赖顺序写入（projects 在 tasks / goals / resources 之前）
    for (const table of [
      "research_items",
      "resources",
      "goals",
      "automations",
      "focus_sessions",
      "inbox_items",
      "tasks",
      "notes",
      "bookmarks",
      "ai_prompts",
      "projects",
      "settings",
    ]) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
    db.prepare("DELETE FROM sqlite_sequence").run();

    const insertProject = db.prepare(`
      INSERT INTO projects
        (id, name, path, description, category, ide, status, next_step, kind,
         last_opened, updated_at, created_at)
      VALUES
        (@id, @name, @path, @description, @category, @ide, @status, @next_step, @kind,
         @last_opened, @updated_at, @created_at)
    `);
    for (const item of payload.projects ?? []) {
      insertProject.run({
        id: item.id ?? null,
        name: item.name,
        path: item.path,
        description: item.description ?? "",
        category: item.category ?? "Frontend",
        ide: item.ide ?? "Cursor",
        status: item.status ?? "active",
        next_step: item.next_step ?? "",
        kind: item.kind ?? "code",
        last_opened: item.last_opened ?? null,
        updated_at: item.updated_at ?? item.last_opened ?? item.created_at ?? null,
        created_at: item.created_at ?? now.toISOString(),
      });
    }
    counts.projects = (payload.projects ?? []).length;

    const insertTask = db.prepare(`
      INSERT INTO tasks
        (id, title, description, status, priority, tags, due_date,
         completed_at, focus_seconds, project_id, pinned_date, created_at, updated_at)
      VALUES
        (@id, @title, @description, @status, @priority, @tags, @due_date,
         @completed_at, @focus_seconds, @project_id, @pinned_date, @created_at, @updated_at)
    `);
    for (const item of payload.tasks ?? []) {
      insertTask.run({
        id: item.id ?? null,
        title: item.title,
        description: item.description ?? "",
        status: item.status ?? "todo",
        priority: item.priority ?? "medium",
        tags: item.tags ?? "",
        due_date: item.due_date ?? null,
        completed_at: item.completed_at ?? null,
        focus_seconds: item.focus_seconds ?? 0,
        project_id: item.project_id ?? null,
        pinned_date: item.pinned_date ?? null,
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? item.created_at ?? now.toISOString(),
      });
    }
    counts.tasks = (payload.tasks ?? []).length;

    const insertBookmark = db.prepare(`
      INSERT INTO bookmarks (id, title, url, icon, category, sort_order, clicks, created_at)
      VALUES (@id, @title, @url, @icon, @category, @sort_order, @clicks, @created_at)
    `);
    for (const item of payload.bookmarks ?? []) {
      insertBookmark.run({
        id: item.id ?? null,
        title: item.title,
        url: item.url,
        icon: item.icon ?? "globe",
        category: item.category ?? "常用",
        sort_order: item.sort_order ?? 0,
        clicks: item.clicks ?? 0,
        created_at: item.created_at ?? now.toISOString(),
      });
    }
    counts.bookmarks = (payload.bookmarks ?? []).length;

    const insertNote = db.prepare(`
      INSERT INTO notes
        (id, title, content, category, is_snippet, language, is_pinned, created_at, updated_at)
      VALUES
        (@id, @title, @content, @category, @is_snippet, @language, @is_pinned, @created_at, @updated_at)
    `);
    for (const item of payload.notes ?? []) {
      insertNote.run({
        id: item.id ?? null,
        title: item.title,
        content: item.content ?? "",
        category: item.category ?? "速记",
        is_snippet: item.is_snippet ?? 0,
        language: item.language ?? "markdown",
        is_pinned: item.is_pinned ?? 0,
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? item.created_at ?? now.toISOString(),
      });
    }
    counts.notes = (payload.notes ?? []).length;

    const insertPrompt = db.prepare(`
      INSERT INTO ai_prompts (id, title, prompt, category, tags, created_at)
      VALUES (@id, @title, @prompt, @category, @tags, @created_at)
    `);
    for (const item of payload.prompts ?? []) {
      insertPrompt.run({
        id: item.id ?? null,
        title: item.title,
        prompt: item.prompt,
        category: item.category ?? "开发",
        tags: item.tags ?? "",
        created_at: item.created_at ?? now.toISOString(),
      });
    }
    counts.prompts = (payload.prompts ?? []).length;

    const insertInbox = db.prepare(`
      INSERT INTO inbox_items (id, content, kind, created_at)
      VALUES (@id, @content, @kind, @created_at)
    `);
    for (const item of payload.inbox ?? []) {
      insertInbox.run({
        id: item.id ?? null,
        content: item.content,
        kind: item.kind ?? "text",
        created_at: item.created_at ?? now.toISOString(),
      });
    }
    counts.inbox = (payload.inbox ?? []).length;

    const insertFocus = db.prepare(`
      INSERT INTO focus_sessions (id, task_id, seconds, started_at, created_at)
      VALUES (@id, @task_id, @seconds, @started_at, @created_at)
    `);
    for (const item of payload.focusSessions ?? []) {
      insertFocus.run({
        id: item.id ?? null,
        task_id: item.task_id ?? null,
        seconds: item.seconds,
        started_at: item.started_at ?? item.created_at ?? now.toISOString(),
        created_at: item.created_at ?? now.toISOString(),
      });
    }
    counts.focusSessions = (payload.focusSessions ?? []).length;

    const insertAutomation = db.prepare(`
      INSERT INTO automations
        (id, name, description, cadence_minutes, probe, target, on_demand, enabled,
         last_run_at, last_output, created_at, updated_at)
      VALUES
        (@id, @name, @description, @cadence_minutes, @probe, @target, @on_demand, @enabled,
         @last_run_at, @last_output, @created_at, @updated_at)
    `);
    for (const item of payload.automations ?? []) {
      insertAutomation.run({
        id: item.id ?? null,
        name: item.name,
        description: item.description ?? "",
        cadence_minutes: item.cadence_minutes ?? 1440,
        probe: item.probe ?? "heartbeat_file",
        target: item.target ?? "",
        on_demand: item.on_demand ?? 0,
        enabled: item.enabled ?? 1,
        last_run_at: item.last_run_at ?? null,
        last_output: item.last_output ?? null,
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? now.toISOString(),
      });
    }
    counts.automations = (payload.automations ?? []).length;

    const insertGoal = db.prepare(`
      INSERT INTO goals
        (id, title, current_value, target_value, unit, deadline, source, synced_at,
         project_id, created_at, updated_at)
      VALUES
        (@id, @title, @current_value, @target_value, @unit, @deadline, @source, @synced_at,
         @project_id, @created_at, @updated_at)
    `);
    for (const item of payload.goals ?? []) {
      insertGoal.run({
        id: item.id ?? null,
        title: item.title,
        current_value: item.current_value ?? null,
        target_value: item.target_value ?? 0,
        unit: item.unit ?? "",
        deadline: item.deadline ?? null,
        source: item.source ?? "手动",
        synced_at: item.synced_at ?? null,
        project_id: item.project_id ?? null,
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? now.toISOString(),
      });
    }
    counts.goals = (payload.goals ?? []).length;

    const insertResearch = db.prepare(`
      INSERT INTO research_items
        (id, question, source_url, conclusion, verdict, created_at, updated_at)
      VALUES
        (@id, @question, @source_url, @conclusion, @verdict, @created_at, @updated_at)
    `);
    for (const item of payload.research ?? []) {
      insertResearch.run({
        id: item.id ?? null,
        question: item.question,
        source_url: item.source_url ?? "",
        conclusion: item.conclusion ?? "",
        verdict: item.verdict ?? "pending",
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? now.toISOString(),
      });
    }
    counts.research = (payload.research ?? []).length;

    const insertResource = db.prepare(`
      INSERT INTO resources
        (id, name, type, purpose, status, credential_location, expires_at, open_url,
         project_id, created_at, updated_at)
      VALUES
        (@id, @name, @type, @purpose, @status, @credential_location, @expires_at, @open_url,
         @project_id, @created_at, @updated_at)
    `);
    for (const item of payload.resources ?? []) {
      insertResource.run({
        id: item.id ?? null,
        name: item.name,
        type: item.type ?? "other",
        purpose: item.purpose ?? "",
        status: item.status ?? "unknown",
        credential_location: item.credential_location ?? "",
        expires_at: item.expires_at ?? null,
        open_url: item.open_url ?? null,
        project_id: item.project_id ?? null,
        created_at: item.created_at ?? now.toISOString(),
        updated_at: item.updated_at ?? now.toISOString(),
      });
    }
    counts.resources = (payload.resources ?? []).length;

    const insertSetting = db.prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)"
    );
    for (const [key, value] of Object.entries(payload.settings ?? {})) {
      if (typeof value === "string") insertSetting.run(key, value, now.toISOString());
    }
    counts.settings = Object.keys(payload.settings ?? {}).length;

    // 重建 FTS 索引，让导入后的书签 / 笔记可被 ⌘K 搜索
    db.prepare("INSERT INTO notes_fts(notes_fts) VALUES ('rebuild')").run();
    db.prepare("INSERT INTO bookmarks_fts(bookmarks_fts) VALUES ('rebuild')").run();
  });

  try {
    run();
  } catch (error) {
    db.close();
    fail(`导入失败，事务已回滚：${error instanceof Error ? error.message : String(error)}`);
  }

  db.close();
  console.log("✔ 导入完成（单事务）：");
  for (const [key, value] of Object.entries(counts)) {
    console.log(`  - ${key}: ${value}`);
  }
  console.log(`\n备份文件保留在 ${path.relative(ROOT, backupPath)}，确认无误后可删除。`);
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
