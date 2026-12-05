import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { NextResponse } from "next/server";
import {
  AIPrompt,
  ApiResponse,
  Bookmark,
  FocusDay,
  InboxItem,
  Note,
  Project,
  Task,
} from "@/types/workbench";

const dbPath = process.env.WORKBENCH_DB_PATH
  ? path.resolve(process.env.WORKBENCH_DB_PATH)
  : path.join(path.resolve(process.cwd(), "data"), "workbench.sqlite");

// 确保数据库所在目录存在（测试可用 WORKBENCH_DB_PATH 指向临时目录）
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

/**
 * 连接挂在 globalThis 上：next dev 热更新会重新执行模块，模块级变量随之重置，
 * 容易重复打开 SQLite 连接；挂在 globalThis 上可跨模块实例复用同一个连接。
 */
const globalForDb = globalThis as typeof globalThis & {
  __workbenchDb?: Database.Database;
};

export function getDb(): Database.Database {
  if (!globalForDb.__workbenchDb) {
    const db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    initSchema(db);
    globalForDb.__workbenchDb = db;
  }
  return globalForDb.__workbenchDb;
}

/** 仅供测试：关闭并丢弃全局连接，以便切换到另一个 WORKBENCH_DB_PATH */
export function closeDb() {
  if (globalForDb.__workbenchDb) {
    globalForDb.__workbenchDb.close();
    globalForDb.__workbenchDb = undefined;
  }
}

// Ponytail pattern: reusable standard API response wrappers
export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json<ApiResponse<T>>({ success: true, data }, { status });
}

export function apiError(error: string, status = 400) {
  return NextResponse.json<ApiResponse>({ success: false, error }, { status });
}

/** 把 catch 到的未知异常收敛成可展示的文案 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "未知错误";
}

// Ponytail pattern: Concise, robust DB repository service
export const dbService = {
  bookmarks: {
    getAll(): Bookmark[] {
      return getDb().prepare("SELECT * FROM bookmarks ORDER BY sort_order ASC, clicks DESC, id ASC").all() as Bookmark[];
    },
    create(data: { title: string; url: string; icon?: string; category?: string }): Bookmark {
      const db = getDb();
      const stmt = db.prepare("INSERT INTO bookmarks (title, url, icon, category) VALUES (?, ?, ?, ?)");
      const res = stmt.run(data.title, data.url, data.icon || "globe", data.category || "常用");
      return db.prepare("SELECT * FROM bookmarks WHERE id = ?").get(res.lastInsertRowid) as Bookmark;
    },
    click(id: number): Bookmark | undefined {
      const db = getDb();
      db.prepare("UPDATE bookmarks SET clicks = clicks + 1 WHERE id = ?").run(id);
      return db.prepare("SELECT * FROM bookmarks WHERE id = ?").get(id) as Bookmark;
    },
    update(id: number, data: Partial<Bookmark>): Bookmark | undefined {
      const db = getDb();
      db.prepare(`
        UPDATE bookmarks SET
          title = COALESCE(?, title),
          url = COALESCE(?, url),
          icon = COALESCE(?, icon),
          category = COALESCE(?, category)
        WHERE id = ?
      `).run(data.title, data.url, data.icon, data.category, id);
      return db.prepare("SELECT * FROM bookmarks WHERE id = ?").get(id) as Bookmark;
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM bookmarks WHERE id = ?").run(id);
    },
  },

  tasks: {
    getAll(): Task[] {
      return getDb().prepare(`
        SELECT * FROM tasks 
        ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, 
        created_at DESC
      `).all() as Task[];
    },
    create(data: { title: string; description?: string; status?: string; priority?: string; tags?: string; due_date?: string | null }): Task {
      const db = getDb();
      const stmt = db.prepare("INSERT INTO tasks (title, description, status, priority, tags, due_date) VALUES (?, ?, ?, ?, ?, ?)");
      const res = stmt.run(data.title, data.description || "", data.status || "todo", data.priority || "medium", data.tags || "", data.due_date || null);
      if ((data.status || "todo") === "done") {
        db.prepare("UPDATE tasks SET completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(res.lastInsertRowid);
      }
      return db.prepare("SELECT * FROM tasks WHERE id = ?").get(res.lastInsertRowid) as Task;
    },
    update(id: number, data: Partial<Task>): Task | undefined {
      const db = getDb();
      // 只更新显式传入的字段：COALESCE 写法会把 null 当成「保持原值」，
      // 导致「清除截止日期」静默失败。
      const fields: Array<keyof Task> = [
        "title",
        "description",
        "status",
        "priority",
        "tags",
        "due_date",
      ];
      const entries = fields.filter((field) => data[field] !== undefined);
      if (entries.length > 0) {
        const assignments = entries.map((field) => `${field} = ?`);
        const values = entries.map((field) => data[field]);
        // 首次完成时记录时间，回退到非 done 时清空，热力图才不会重复计数
        if (data.status === "done") {
          assignments.push("completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)");
        } else if (data.status !== undefined) {
          assignments.push("completed_at = NULL");
        }
        db.prepare(
          `UPDATE tasks SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).run(...values, id);
      }
      return db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Task;
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM tasks WHERE id = ?").run(id);
    },
  },

  notes: {
    getAll(): Note[] {
      return getDb().prepare("SELECT * FROM notes ORDER BY is_pinned DESC, updated_at DESC").all() as Note[];
    },
    create(data: { title: string; content?: string; category?: string; is_snippet?: number; language?: string; is_pinned?: number }): Note {
      const db = getDb();
      const stmt = db.prepare("INSERT INTO notes (title, content, category, is_snippet, language, is_pinned) VALUES (?, ?, ?, ?, ?, ?)");
      const res = stmt.run(data.title, data.content || "", data.category || "速记", data.is_snippet || 0, data.language || "markdown", data.is_pinned || 0);
      return db.prepare("SELECT * FROM notes WHERE id = ?").get(res.lastInsertRowid) as Note;
    },
    update(id: number, data: Partial<Note>): Note | undefined {
      const db = getDb();
      db.prepare(`
        UPDATE notes SET
          title = COALESCE(?, title),
          content = COALESCE(?, content),
          category = COALESCE(?, category),
          is_snippet = COALESCE(?, is_snippet),
          language = COALESCE(?, language),
          is_pinned = COALESCE(?, is_pinned),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(data.title, data.content, data.category, data.is_snippet, data.language, data.is_pinned, id);
      return db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as Note;
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM notes WHERE id = ?").run(id);
    },
  },

  projects: {
    getAll(): Project[] {
      return getDb().prepare("SELECT * FROM projects ORDER BY last_opened DESC, created_at DESC").all() as Project[];
    },
    create(data: { name: string; path: string; description?: string; category?: string; ide?: string }): Project {
      const db = getDb();
      const stmt = db.prepare("INSERT INTO projects (name, path, description, category, ide) VALUES (?, ?, ?, ?, ?)");
      const res = stmt.run(data.name, data.path, data.description || "", data.category || "Frontend", data.ide || "Cursor");
      return db.prepare("SELECT * FROM projects WHERE id = ?").get(res.lastInsertRowid) as Project;
    },
    touch(id: number) {
      getDb().prepare("UPDATE projects SET last_opened = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM projects WHERE id = ?").run(id);
    },
  },

  prompts: {
    getAll(): AIPrompt[] {
      return getDb().prepare("SELECT * FROM ai_prompts ORDER BY id DESC").all() as AIPrompt[];
    },
    create(data: { title: string; prompt: string; category?: string; tags?: string }): AIPrompt {
      const db = getDb();
      const stmt = db.prepare("INSERT INTO ai_prompts (title, prompt, category, tags) VALUES (?, ?, ?, ?)");
      const res = stmt.run(data.title, data.prompt, data.category || "通用", data.tags || "");
      return db.prepare("SELECT * FROM ai_prompts WHERE id = ?").get(res.lastInsertRowid) as AIPrompt;
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM ai_prompts WHERE id = ?").run(id);
    },
  },

  settings: {
    getAll(): Record<string, string> {
      const rows = getDb().prepare("SELECT key, value FROM settings").all() as {
        key: string;
        value: string;
      }[];
      return Object.fromEntries(rows.map((row) => [row.key, row.value]));
    },
    set(key: string, value: string) {
      getDb()
        .prepare(
          `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
        )
        .run(key, value);
    },
  },

  focus: {
    /** 记录一次专注；taskId 存在时同步累加到 tasks.focus_seconds */
    record(taskId: number | null, seconds: number) {
      const value = Math.round(seconds);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error("专注时长不合法");
      }
      const db = getDb();
      const run = db.transaction(() => {
        db.prepare("INSERT INTO focus_sessions (task_id, seconds) VALUES (?, ?)").run(
          taskId,
          value
        );
        if (taskId) {
          db.prepare(
            "UPDATE tasks SET focus_seconds = COALESCE(focus_seconds, 0) + ? WHERE id = ?"
          ).run(value, taskId);
        }
      });
      run();
    },

    /** 最近 N 天的专注秒数与完成任务数，只返回有数据的日期 */
    stats(days = 84): FocusDay[] {
      const span = Math.min(Math.max(Math.trunc(days), 1), 366);
      const lookback = `-${span - 1} days`;
      const db = getDb();

      const focusRows = db
        .prepare(
          `SELECT date(created_at, 'localtime') AS day, SUM(seconds) AS seconds
           FROM focus_sessions
           WHERE date(created_at, 'localtime') >= date('now', 'localtime', ?)
           GROUP BY day`
        )
        .all(lookback) as { day: string; seconds: number }[];

      const doneRows = db
        .prepare(
          `SELECT date(completed_at, 'localtime') AS day, COUNT(*) AS count
           FROM tasks
           WHERE status = 'done' AND completed_at IS NOT NULL
             AND date(completed_at, 'localtime') >= date('now', 'localtime', ?)
           GROUP BY day`
        )
        .all(lookback) as { day: string; count: number }[];

      const byDay = new Map<string, FocusDay>();
      const ensure = (date: string): FocusDay => {
        const existing = byDay.get(date);
        if (existing) return existing;
        const created = { date, focusSeconds: 0, completedTasks: 0 };
        byDay.set(date, created);
        return created;
      };

      for (const row of focusRows) ensure(row.day).focusSeconds = row.seconds || 0;
      for (const row of doneRows) ensure(row.day).completedTasks = row.count || 0;

      return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
    },
  },

  inbox: {
    getAll(): InboxItem[] {
      return getDb()
        .prepare("SELECT * FROM inbox_items ORDER BY id DESC")
        .all() as InboxItem[];
    },
    get(id: number): InboxItem | undefined {
      return getDb().prepare("SELECT * FROM inbox_items WHERE id = ?").get(id) as
        | InboxItem
        | undefined;
    },
    create(content: string, kind: string): InboxItem {
      const db = getDb();
      const res = db
        .prepare("INSERT INTO inbox_items (content, kind) VALUES (?, ?)")
        .run(content, kind);
      return db.prepare("SELECT * FROM inbox_items WHERE id = ?").get(res.lastInsertRowid) as InboxItem;
    },
    delete(id: number) {
      getDb().prepare("DELETE FROM inbox_items WHERE id = ?").run(id);
    },
  },

  search: {
    /** 全文检索：>=3 字符走 FTS5 trigram，短词回退 LIKE（trigram 索引无法匹配 1-2 字） */
    query(raw: string): { notes: Note[]; bookmarks: Bookmark[] } {
      const q = raw.trim();
      if (!q) return { notes: [], bookmarks: [] };
      const db = getDb();

      if (q.length >= 3) {
        const match = `"${q.replace(/"/g, '""')}"`;
        return {
          notes: db
            .prepare(
              `SELECT n.* FROM notes_fts f JOIN notes n ON n.id = f.rowid
               WHERE notes_fts MATCH ? LIMIT 20`
            )
            .all(match) as Note[],
          bookmarks: db
            .prepare(
              `SELECT b.* FROM bookmarks_fts f JOIN bookmarks b ON b.id = f.rowid
               WHERE bookmarks_fts MATCH ? LIMIT 20`
            )
            .all(match) as Bookmark[],
        };
      }

      const like = `%${q.replace(/[%_]/g, (ch) => `\\${ch}`)}%`;
      return {
        notes: db
          .prepare(
            `SELECT * FROM notes
             WHERE title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\'
             LIMIT 20`
          )
          .all(like, like, like) as Note[],
        bookmarks: db
          .prepare(
            `SELECT * FROM bookmarks
             WHERE title LIKE ? ESCAPE '\\' OR url LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\'
             LIMIT 20`
          )
          .all(like, like, like) as Bookmark[],
      };
    },
  },
};

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      icon TEXT,
      category TEXT DEFAULT '常用',
      sort_order INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT DEFAULT 'todo',
      priority TEXT DEFAULT 'medium',
      tags TEXT DEFAULT '',
      due_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT DEFAULT '',
      category TEXT DEFAULT '速记',
      is_snippet INTEGER DEFAULT 0,
      language TEXT DEFAULT 'markdown',
      is_pinned INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'Frontend',
      ide TEXT DEFAULT 'Cursor',
      last_opened DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS ai_prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      category TEXT DEFAULT '开发',
      tags TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  runMigrations(db);
  seedInitialData(db);
}

/**
 * 增量迁移：用 SQLite 自带的 PRAGMA user_version 记录已执行的版本。
 * 基线建表是 CREATE TABLE IF NOT EXISTS（等价 v0），老库没有 user_version 时从 0 开始。
 * 之后改表结构只需在数组末尾追加一个迁移函数，老库升级、新库一次到位。
 */
const MIGRATIONS: Array<(db: Database.Database) => void> = [
  // v1: 为高频查询字段补索引（看板按状态、截止日期过滤，书签按分类检索）
  (db) => {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
      CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
      CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at);
      CREATE INDEX IF NOT EXISTS idx_bookmarks_category ON bookmarks(category);
      CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at);
    `);
  },
  // v2: 书签 / 笔记的 FTS5 全文检索（外部内容表 + 同步触发器）
  (db) => {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
        title, content, category,
        content='notes', content_rowid='id', tokenize='trigram'
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS bookmarks_fts USING fts5(
        title, url, category,
        content='bookmarks', content_rowid='id', tokenize='trigram'
      );

      CREATE TRIGGER IF NOT EXISTS notes_fts_ai AFTER INSERT ON notes BEGIN
        INSERT INTO notes_fts(rowid, title, content, category)
        VALUES (new.id, new.title, new.content, new.category);
      END;
      CREATE TRIGGER IF NOT EXISTS notes_fts_ad AFTER DELETE ON notes BEGIN
        INSERT INTO notes_fts(notes_fts, rowid, title, content, category)
        VALUES ('delete', old.id, old.title, old.content, old.category);
      END;
      CREATE TRIGGER IF NOT EXISTS notes_fts_au AFTER UPDATE ON notes BEGIN
        INSERT INTO notes_fts(notes_fts, rowid, title, content, category)
        VALUES ('delete', old.id, old.title, old.content, old.category);
        INSERT INTO notes_fts(rowid, title, content, category)
        VALUES (new.id, new.title, new.content, new.category);
      END;

      CREATE TRIGGER IF NOT EXISTS bookmarks_fts_ai AFTER INSERT ON bookmarks BEGIN
        INSERT INTO bookmarks_fts(rowid, title, url, category)
        VALUES (new.id, new.title, new.url, new.category);
      END;
      CREATE TRIGGER IF NOT EXISTS bookmarks_fts_ad AFTER DELETE ON bookmarks BEGIN
        INSERT INTO bookmarks_fts(bookmarks_fts, rowid, title, url, category)
        VALUES ('delete', old.id, old.title, old.url, old.category);
      END;
      CREATE TRIGGER IF NOT EXISTS bookmarks_fts_au AFTER UPDATE ON bookmarks BEGIN
        INSERT INTO bookmarks_fts(bookmarks_fts, rowid, title, url, category)
        VALUES ('delete', old.id, old.title, old.url, old.category);
        INSERT INTO bookmarks_fts(rowid, title, url, category)
        VALUES (new.id, new.title, new.url, new.category);
      END;

      INSERT INTO notes_fts(notes_fts) VALUES ('rebuild');
      INSERT INTO bookmarks_fts(bookmarks_fts) VALUES ('rebuild');
    `);
  },
  // v3: 键值设置表（仪表盘布局等界面偏好）
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
  },
  // v4: 专注计时 / 推进热力图 / 快速收件箱
  (db) => {
    db.exec(`
      ALTER TABLE tasks ADD COLUMN completed_at TEXT;
      ALTER TABLE tasks ADD COLUMN focus_seconds INTEGER DEFAULT 0;

      CREATE TABLE IF NOT EXISTS focus_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER,
        seconds INTEGER NOT NULL,
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_focus_sessions_created_at ON focus_sessions(created_at);

      CREATE TABLE IF NOT EXISTS inbox_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        kind TEXT DEFAULT 'text',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
    // 老库里已完成的任务用 updated_at 回填完成时间
    db.exec(
      "UPDATE tasks SET completed_at = updated_at WHERE status = 'done' AND completed_at IS NULL"
    );
  },
];

function runMigrations(db: Database.Database) {
  const currentVersion = Number(db.pragma("user_version", { simple: true })) || 0;
  for (let version = currentVersion; version < MIGRATIONS.length; version += 1) {
    const migrate = db.transaction(() => {
      MIGRATIONS[version](db);
      db.pragma(`user_version = ${version + 1}`);
    });
    migrate();
  }
}

function seedInitialData(db: Database.Database) {
  const bookmarkCount = (db.prepare("SELECT COUNT(*) as count FROM bookmarks").get() as { count: number }).count;
  if (bookmarkCount === 0) {
    const insertBookmark = db.prepare("INSERT INTO bookmarks (title, url, icon, category, sort_order) VALUES (?, ?, ?, ?, ?)");
    const defaultBookmarks = [
      ["GitHub", "https://github.com", "github", "开发", 1],
      ["V2EX", "https://v2ex.com", "globe", "社区", 2],
      ["Twitter / X", "https://x.com", "twitter", "社交", 3],
      ["ChatGPT", "https://chatgpt.com", "bot", "AI", 4],
      ["Claude", "https://claude.ai", "sparkles", "AI", 5],
      ["Figma", "https://figma.com", "figma", "设计", 6],
      ["Vercel", "https://vercel.com", "triangle", "部署", 7],
      ["Bilibili", "https://bilibili.com", "tv", "媒体", 8],
      ["YouTube", "https://youtube.com", "play", "媒体", 9],
    ];
    for (const bm of defaultBookmarks) insertBookmark.run(...bm);
  }

  const taskCount = (db.prepare("SELECT COUNT(*) as count FROM tasks").get() as { count: number }).count;
  if (taskCount === 0) {
    const insertTask = db.prepare("INSERT INTO tasks (title, description, status, priority, tags) VALUES (?, ?, ?, ?, ?)");
    insertTask.run("初始化 Workbench 工作台", "配置深色毛玻璃主题与核心模块", "done", "high", "Setup,Dev");
    insertTask.run("自定义个人导航书签与分类", "添加平时最常用的高频网站与开发面板", "in_progress", "high", "Productivity");
    insertTask.run("添加常用本地项目目录", "支持一键唤起 Cursor / VS Code 打开工作空间", "todo", "medium", "Projects");
    insertTask.run("整理常用终端命令与代码片段", "归档 Git 高频指令、Docker 常用配置等", "todo", "low", "Snippets");
  }

  const noteCount = (db.prepare("SELECT COUNT(*) as count FROM notes").get() as { count: number }).count;
  if (noteCount === 0) {
    const insertNote = db.prepare("INSERT INTO notes (title, content, category, is_snippet, language, is_pinned) VALUES (?, ?, ?, ?, ?, ?)");
    insertNote.run(
      "欢迎使用个人工作台 🚀",
      "## 核心特性\n- 🍏 **苹果风毛玻璃视觉**：深邃质感，流动环境光晕\n- ⚡ **全键盘快捷启动 (Cmd+K)**：随手搜书签、笔记与动作\n- 📊 **系统资源监测**：本地 CPU 与内存状态实时显示\n- 💼 **项目即点即开**：本地轻量 SQLite 驱动，无多余网络开销\n\n随时在输入框中创建你的灵感记录与常用代码！",
      "指南", 0, "markdown", 1
    );
    insertNote.run(
      "macOS 常用终端快捷命令",
      "```bash\n# 刷新 DNS 缓存\nsudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder\n\n# 查看占用某端口的进程\nlsof -i :3000\n\n# 终止端口进程\nkill -9 $(lsof -t -i:3000)\n```",
      "终端", 1, "bash", 1
    );
  }

  const promptCount = (db.prepare("SELECT COUNT(*) as count FROM ai_prompts").get() as { count: number }).count;
  if (promptCount === 0) {
    const insertPrompt = db.prepare("INSERT INTO ai_prompts (title, prompt, category, tags) VALUES (?, ?, ?, ?)");
    insertPrompt.run("代码严谨审查 (Code Review)", "请作为一名拥有10年经验的资深系统架构师，对以下代码进行严苛的代码审查：重点关注内存泄漏、边缘条件处理、安全隐患、性能瓶颈以及架构解耦建议。", "代码", "Review,Architecture");
    insertPrompt.run("TypeScript 高级类型推导助手", "请帮我为以下业务数据结构编写严格且具备类型安全保护的 TypeScript 类型定义，充分利用泛型、条件类型与模板字面量类型。", "代码", "TypeScript");
    insertPrompt.run("文案高级润色", "请将以下粗糙的技术或产品描述，改写为符合 Apple 风格的极简、有力量感、优雅且具说服力的发布文案。", "文案", "Apple,Copywriting");
  }

  const projectCount = (db.prepare("SELECT COUNT(*) as count FROM projects").get() as { count: number }).count;
  if (projectCount === 0) {
    const insertProject = db.prepare("INSERT INTO projects (name, path, description, category, ide) VALUES (?, ?, ?, ?, ?)");
    insertProject.run("Workbench (当前工作台)", "/Users/chenxingyu/Desktop/mine/Workbench", "个人极客生产力中枢", "Next.js", "Cursor");
  }
}
