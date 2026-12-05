import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { NextResponse } from "next/server";
import { Bookmark, Task, Note, Project, AIPrompt, ApiResponse } from "@/types/workbench";

const dbDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, "workbench.sqlite");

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
      return db.prepare("SELECT * FROM tasks WHERE id = ?").get(res.lastInsertRowid) as Task;
    },
    update(id: number, data: Partial<Task>): Task | undefined {
      const db = getDb();
      db.prepare(`
        UPDATE tasks SET
          title = COALESCE(?, title),
          description = COALESCE(?, description),
          status = COALESCE(?, status),
          priority = COALESCE(?, priority),
          tags = COALESCE(?, tags),
          due_date = COALESCE(?, due_date),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(data.title, data.description, data.status, data.priority, data.tags, data.due_date, id);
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
