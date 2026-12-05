import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// db.ts 顶层 import 了 next/server；单测里只需要它的响应包装，替换成极简实现即可。
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      body,
      status: init?.status ?? 200,
    }),
  },
}));

let tempDir: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "workbench-db-"));
  process.env.WORKBENCH_DB_PATH = path.join(tempDir, "workbench.sqlite");
  vi.resetModules();
});

afterEach(async () => {
  // 关闭 globalThis 上的连接，再清理临时目录（含 -wal / -shm）
  const { closeDb } = await import("@/lib/db");
  closeDb();
  delete process.env.WORKBENCH_DB_PATH;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

/** 复刻迁移前的老库基线表结构（等价 db.ts 的 CREATE TABLE IF NOT EXISTS） */
function createLegacyDatabase(file: string) {
  const legacy = new Database(file);
  legacy.exec(`
    CREATE TABLE bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, url TEXT NOT NULL, icon TEXT,
      category TEXT DEFAULT '常用', sort_order INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, description TEXT DEFAULT '', status TEXT DEFAULT 'todo',
      priority TEXT DEFAULT 'medium', tags TEXT DEFAULT '',
      due_date TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, content TEXT DEFAULT '', category TEXT DEFAULT '速记',
      is_snippet INTEGER DEFAULT 0, language TEXT DEFAULT 'markdown',
      is_pinned INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, path TEXT NOT NULL, description TEXT DEFAULT '',
      category TEXT DEFAULT 'Frontend', ide TEXT DEFAULT 'Cursor',
      last_opened DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE ai_prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, prompt TEXT NOT NULL,
      category TEXT DEFAULT '开发', tags TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  legacy
    .prepare("INSERT INTO notes (title, content, category) VALUES (?, ?, ?)")
    .run("旧库遗留笔记", "迁移前写入的遗留数据检索关键词", "速记");
  legacy.close();
}

describe("数据库初始化与增量迁移", () => {
  it("新库一次升级到最新版本，并建好索引、FTS 与 settings 表", async () => {
    const { getDb } = await import("@/lib/db");
    const db = getDb();

    expect(db.pragma("user_version", { simple: true })).toBe(5);

    const objects = (
      db.prepare("SELECT name, type FROM sqlite_master").all() as {
        name: string;
        type: string;
      }[]
    ).map((row) => row.name);

    expect(objects).toEqual(
      expect.arrayContaining([
        "idx_tasks_status",
        "idx_tasks_due_date",
        "idx_bookmarks_category",
        "notes_fts",
        "bookmarks_fts",
        "notes_fts_ai",
        "bookmarks_fts_au",
        "settings",
      ])
    );
  });

  it("关闭后重开不会重复执行迁移或重复写入种子数据", async () => {
    const first = await import("@/lib/db");
    const bookmarkCount = first.dbService.bookmarks.getAll().length;
    const noteCount = first.dbService.notes.getAll().length;

    first.closeDb();
    const reopened = await import("@/lib/db");
    const db = reopened.getDb();

    expect(db.pragma("user_version", { simple: true })).toBe(5);
    expect(reopened.dbService.bookmarks.getAll()).toHaveLength(bookmarkCount);
    expect(reopened.dbService.notes.getAll()).toHaveLength(noteCount);
  });

  it("老库（user_version = 0）升级后补齐结构，并重建存量数据的全文索引", async () => {
    const legacyPath = path.join(tempDir, "legacy.sqlite");
    createLegacyDatabase(legacyPath);
    process.env.WORKBENCH_DB_PATH = legacyPath;

    const { getDb, dbService } = await import("@/lib/db");
    const db = getDb();

    expect(db.pragma("user_version", { simple: true })).toBe(5);
    const tables = (
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
        name: string;
      }[]
    ).map((row) => row.name);
    expect(tables).toEqual(expect.arrayContaining(["notes_fts", "bookmarks_fts", "settings"]));

    // 迁移里的 FTS rebuild 应把迁移前已有的笔记纳入检索
    const found = dbService.search.query("遗留数据检索");
    expect(found.notes.map((note) => note.title)).toContain("旧库遗留笔记");
  });
});

describe("dbService 全文检索", () => {
  it("3 个字符以上走 FTS5 trigram，能命中标题与正文", async () => {
    const { dbService } = await import("@/lib/db");
    dbService.notes.create({
      title: "向量数据库实践",
      content: "用 SQLite FTS5 搭建本地检索层",
      category: "技术",
    });

    const byTitle = dbService.search.query("向量数据库");
    expect(byTitle.notes.map((note) => note.title)).toContain("向量数据库实践");

    const byContent = dbService.search.query("本地检索");
    expect(byContent.notes.map((note) => note.title)).toContain("向量数据库实践");
  });

  it("1-2 个字符回退 LIKE，短词也能命中", async () => {
    const { dbService } = await import("@/lib/db");
    dbService.bookmarks.create({ title: "周报模板", url: "https://example.com/report" });

    const result = dbService.search.query("周报");

    expect(result.bookmarks.map((bookmark) => bookmark.title)).toContain("周报模板");
  });

  it("LIKE 分支会转义 % 与 _ 通配符", async () => {
    const { dbService } = await import("@/lib/db");
    dbService.bookmarks.create({ title: "100% 完成", url: "https://example.com/done" });
    dbService.bookmarks.create({ title: "100 分完成", url: "https://example.com/score" });

    const result = dbService.search.query("%");

    // 只应命中字面包含 % 的标题，而不是把 % 当通配符命中所有记录
    expect(result.bookmarks.map((bookmark) => bookmark.title)).toContain("100% 完成");
    expect(result.bookmarks.map((bookmark) => bookmark.title)).not.toContain("100 分完成");
  });

  it("删除笔记后 FTS 索引同步移除", async () => {
    const { dbService } = await import("@/lib/db");
    const note = dbService.notes.create({ title: "临时待删除笔记", content: "仅用于删除测试" });

    expect(dbService.search.query("临时待删除").notes).toHaveLength(1);
    dbService.notes.delete(note.id);
    expect(dbService.search.query("临时待删除").notes).toHaveLength(0);
  });
});

describe("备份导入导出", () => {
  it("collectExportData / toMarkdown 覆盖全部领域，replace 导入可完整还原并重建索引", async () => {
    const { dbService } = await import("@/lib/db");
    const { collectExportData, importData, toMarkdown } = await import("@/lib/backup");

    dbService.notes.create({ title: "备份测试笔记", content: "备份导入导出验证" });
    dbService.tasks.create({ title: "备份任务", priority: "high" });
    const snapshot = collectExportData();

    const markdown = toMarkdown(snapshot);
    expect(markdown).toContain("备份测试笔记");
    expect(markdown).toContain("备份任务");

    const result = importData("replace", snapshot);

    expect(result.bookmarks).toBe(snapshot.bookmarks.length);
    expect(result.tasks).toBe(snapshot.tasks.length);
    expect(result.notes).toBe(snapshot.notes.length);
    expect(result.projects).toBe(snapshot.projects.length);
    expect(result.prompts).toBe(snapshot.prompts.length);
    expect(dbService.notes.getAll().map((note) => note.title)).toContain("备份测试笔记");

    // 导入走的是 INSERT 触发器，FTS 应立即能检索到导入的数据
    expect(dbService.search.query("备份导入导出").notes.map((note) => note.title)).toContain(
      "备份测试笔记"
    );
  });

  it("merge 模式只追加，不清空已有数据", async () => {
    const { dbService } = await import("@/lib/db");
    const { importData } = await import("@/lib/backup");
    const before = dbService.bookmarks.getAll().length;

    const result = importData("merge", {
      bookmarks: [{ title: "新书签", url: "https://example.com/new" }],
    });

    expect(result.bookmarks).toBe(1);
    expect(dbService.bookmarks.getAll()).toHaveLength(before + 1);
  });

  it("settings 支持覆盖写入与读取", async () => {
    const { dbService } = await import("@/lib/db");

    dbService.settings.set("theme", "light");
    dbService.settings.set("theme", "system");

    expect(dbService.settings.getAll()).toMatchObject({ theme: "system" });
  });
});

describe("专注记录与推进统计", () => {
  it("记录专注后累加到任务，并按天汇总", async () => {
    const { dbService } = await import("@/lib/db");
    const task = dbService.tasks.create({ title: "专注任务" });

    dbService.focus.record(task.id, 1500);
    dbService.focus.record(task.id, 300);

    expect(dbService.tasks.getAll().find((item) => item.id === task.id)?.focus_seconds).toBe(1800);

    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
      today.getDate()
    ).padStart(2, "0")}`;
    const stats = dbService.focus.stats(7);
    expect(stats.find((item) => item.date === key)?.focusSeconds).toBe(1800);
  });

  it("非法专注时长直接拒绝", async () => {
    const { dbService } = await import("@/lib/db");
    expect(() => dbService.focus.record(null, 0)).toThrow("专注时长不合法");
    expect(() => dbService.focus.record(null, -10)).toThrow("专注时长不合法");
  });

  it("任务完成时写入 completed_at，回退状态时清空", async () => {
    const { dbService } = await import("@/lib/db");
    const task = dbService.tasks.create({ title: "完成任务" });

    dbService.tasks.update(task.id, { status: "done" });
    const done = dbService.tasks.getAll().find((item) => item.id === task.id);
    expect(done?.completed_at).toBeTruthy();

    dbService.tasks.update(task.id, { status: "in_progress" });
    const reverted = dbService.tasks.getAll().find((item) => item.id === task.id);
    expect(reverted?.completed_at).toBeNull();

    dbService.tasks.update(task.id, { status: "done" });
    const again = dbService.tasks.getAll().find((item) => item.id === task.id);
    expect(again?.completed_at).toBeTruthy();
  });
});

describe("快速收件箱", () => {
  it("创建、读取、删除", async () => {
    const { dbService } = await import("@/lib/db");
    const item = dbService.inbox.create("https://example.com/doc", "link");

    expect(dbService.inbox.get(item.id)).toMatchObject({
      content: "https://example.com/doc",
      kind: "link",
    });
    expect(dbService.inbox.getAll()).toHaveLength(1);

    dbService.inbox.delete(item.id);
    expect(dbService.inbox.get(item.id)).toBeUndefined();
  });

  it("转换为任务后从收件箱移除", async () => {
    const { dbService } = await import("@/lib/db");
    const { convertInboxItem } = await import("@/lib/inbox");
    const item = dbService.inbox.create("修复登录页的边界问题", "text");

    const conversion = convertInboxItem(item, "task");

    expect(conversion.target).toBe("task");
    expect(dbService.tasks.getAll().some((task) => task.id === conversion.id)).toBe(true);
    expect(dbService.inbox.get(item.id)).toBeUndefined();
  });

  it("没有链接的条目不能转成书签", async () => {
    const { dbService } = await import("@/lib/db");
    const { convertInboxItem } = await import("@/lib/inbox");
    const item = dbService.inbox.create("一段没有链接的文本", "text");

    expect(() => convertInboxItem(item, "bookmark")).toThrow("没有可识别的链接");
    // 转换失败时保留原条目
    expect(dbService.inbox.get(item.id)).toBeTruthy();
  });
});
