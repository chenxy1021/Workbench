"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ExternalLink,
  CheckSquare,
  FileCode2,
  FolderGit2,
  LayoutGrid,
  Compass,
  ArrowRight,
  Sparkles,
  ClipboardPaste,
  CornerDownLeft,
  Inbox,
  Sun,
  Activity,
  Target,
  BookOpen,
  KeyRound,
  Pin,
  RefreshCw,
  Telescope,
} from "lucide-react";
import {
  Bookmark,
  DetailItem,
  NavTab,
  NewNoteInput,
  NewResearchInput,
  NewTaskInput,
  Note,
  Project,
  SearchResult,
  Task,
  TaskPriority,
} from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

const statusLabels: Record<string, string> = {
  todo: "待办",
  in_progress: "进行中",
  done: "已完成",
};

const priorityLabels: Record<string, string> = {
  low: "低",
  medium: "普通",
  high: "高",
  urgent: "紧急",
};

const IDE_ORDER = ["Cursor", "VS Code", "Terminal"];

interface CommandPaletteProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onNavigateTab: (tab: NavTab) => void;
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  onOpenProject: (proj: Project, app?: string) => void;
  onOpenBookmark?: (bm: Bookmark) => void;
  onAddTask: (data: NewTaskInput) => void | Promise<void>;
  onAddNote: (data: NewNoteInput) => void | Promise<void>;
  onCreateResearch?: (data: NewResearchInput) => void | Promise<unknown>;
  onRefreshAll?: () => void | Promise<void>;
  onOpenDetail?: (item: DetailItem) => void;
  onNotify?: (message: string, type?: "success" | "error") => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  action: () => void;
  kind?: "project" | "note" | "task" | "bookmark";
  projectId?: number;
  disabled?: boolean;
}

/** 解析 `t 标题 !high` 动词指令 */
function parseTaskVerb(raw: string): { title: string; priority: TaskPriority } | null {
  const match = raw.match(/^t(?:\s+([\s\S]*))?$/);
  if (!match) return null;

  let priority: TaskPriority = "medium";
  const title = (match[1] ?? "")
    .replace(/(?:^|\s)!(high|h|urgent|u|medium|med|m|low|l)(?=\s|$)/gi, (_all, flag: string) => {
      const key = flag.toLowerCase();
      if (key === "h" || key === "high") priority = "high";
      else if (key === "u" || key === "urgent") priority = "urgent";
      else if (key === "l" || key === "low") priority = "low";
      else priority = "medium";
      return "";
    })
    .trim();

  return { title, priority };
}

/** 解析 `n 标题` 动词指令（内容取剪贴板） */
function parseNoteVerb(raw: string): { title: string } | null {
  const match = raw.match(/^n(?:\s+([\s\S]*))?$/);
  if (!match) return null;
  return { title: (match[1] ?? "").trim() };
}

/** 解析 `d 标题`：钉为今日 3 件（本地自然日） */
function parsePinVerb(raw: string): { title: string } | null {
  const match = raw.match(/^d(?:\s+([\s\S]*))?$/);
  if (!match) return null;
  return { title: (match[1] ?? "").trim() };
}

/** 解析 `r 问题`：记一条调研 */
function parseResearchVerb(raw: string): { question: string } | null {
  const match = raw.match(/^r(?:\s+([\s\S]*))?$/);
  if (!match) return null;
  return { question: (match[1] ?? "").trim() };
}

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function CommandPalette({
  isOpen,
  onOpen,
  onClose,
  onNavigateTab,
  bookmarks,
  tasks,
  notes,
  projects,
  onOpenProject,
  onOpenBookmark,
  onAddTask,
  onAddNote,
  onCreateResearch,
  onRefreshAll,
  onOpenDetail,
  onNotify,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [remote, setRemote] = useState<(SearchResult & { q: string }) | null>(null);
  const [projectIde, setProjectIde] = useState<Record<number, string>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          onOpen();
        }
      } else if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onOpen, onClose]);

  // 书签 / 笔记走后端 SQLite FTS5；输入停顿后再请求，避免每个字符都打库
  const trimmed = query.trim();
  useEffect(() => {
    if (trimmed.length < 2 || /^[tn](\s|$)/.test(trimmed)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getDataAdapter()
        .search(trimmed, controller.signal)
        .then((result) => {
          setRemote({ q: trimmed, ...result });
        })
        .catch(() => {
          // 全文检索失败时回落到本地过滤
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const defaultActions: CommandItem[] = [
    {
      id: "nav-today",
      title: "跳转到: 今日",
      subtitle: "今日 3 件、到期任务与异常提醒",
      icon: <Sun className="w-4 h-4 text-amber-400" />,
      action: () => onNavigateTab("today"),
    },
    {
      id: "nav-projects",
      title: "跳转到: 项目",
      subtitle: "项目卡片 / 任务看板，一眼看到最近进展",
      icon: <FolderGit2 className="w-4 h-4 text-amber-400" />,
      action: () => onNavigateTab("projects"),
    },
    {
      id: "nav-automations",
      title: "查自动化状态",
      subtitle: "7 条自动线的最近运行、产出与健康灯",
      icon: <Activity className="w-4 h-4 text-emerald-400" />,
      action: () => onNavigateTab("automations"),
    },
    {
      id: "nav-goals",
      title: "跳转到: 目标",
      subtitle: "数值目标的当前值、目标值与截止时间",
      icon: <Target className="w-4 h-4 text-blue-400" />,
      action: () => onNavigateTab("goals"),
    },
    {
      id: "nav-research",
      title: "跳转到: 调研",
      subtitle: "问题、来源、结论与裁决",
      icon: <BookOpen className="w-4 h-4 text-violet-400" />,
      action: () => onNavigateTab("research"),
    },
    {
      id: "nav-resources",
      title: "跳转到: 资源",
      subtitle: "服务器、账号、API 凭证位置与到期提醒",
      icon: <KeyRound className="w-4 h-4 text-cyan-400" />,
      action: () => onNavigateTab("resources"),
    },
    {
      id: "refresh-all",
      title: "立即同步",
      subtitle: "重新拉取任务、项目、自动化、目标、调研与资源",
      icon: <RefreshCw className="w-4 h-4 text-fg-muted" />,
      action: () => {
        void onRefreshAll?.();
      },
    },
    {
      id: "nav-multica",
      title: "打开 Multica 任务视图",
      subtitle: "进行中 / 已完成筛选，只统计数量，可打开任务目录",
      icon: <Activity className="w-4 h-4 text-indigo-400" />,
      action: () => onNavigateTab("multica"),
    },
    {
      id: "nav-content-calendar",
      title: "打开内容日历",
      subtitle: "按天查看头条 / Threads / 成片任务",
      icon: <BookOpen className="w-4 h-4 text-cyan-400" />,
      action: () => onNavigateTab("content-calendar"),
    },
    {
      id: "nav-dashboard",
      title: "跳转到: 仪表盘",
      subtitle: "全局系统监控与便当盒聚合视图",
      icon: <LayoutGrid className="w-4 h-4 text-blue-400" />,
      action: () => onNavigateTab("dashboard"),
    },
    {
      id: "nav-launcher",
      title: "跳转到: 快捷启动台",
      subtitle: "高频常用网站与分类导航",
      icon: <Compass className="w-4 h-4 text-cyan-400" />,
      action: () => onNavigateTab("launcher"),
    },
    {
      id: "nav-kanban",
      title: "跳转到: 待办看板",
      subtitle: "任务流转、状态推进与计划管理",
      icon: <CheckSquare className="w-4 h-4 text-emerald-400" />,
      action: () => onNavigateTab("kanban"),
    },
    {
      id: "nav-notes",
      title: "跳转到: 速记与代码",
      subtitle: "Markdown 笔记与常用 Shell/代码片段",
      icon: <FileCode2 className="w-4 h-4 text-violet-400" />,
      action: () => onNavigateTab("notes"),
    },
    {
      id: "nav-workspace",
      title: "跳转到: 项目与 AI",
      subtitle: "本地开发项目唤起与提示词模板",
      icon: <FolderGit2 className="w-4 h-4 text-amber-400" />,
      action: () => onNavigateTab("workspace"),
    },
  ];

  const q = trimmed.toLowerCase();
  const searchResults: CommandItem[] = [];

  const taskVerb = parseTaskVerb(trimmed);
  const noteVerb = parseNoteVerb(trimmed);
  const pinVerb = parsePinVerb(trimmed);
  const researchVerb = parseResearchVerb(trimmed);

  const saveClipboardNote = async (titleSeed: string) => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        onNotify?.("剪贴板为空，未创建速记", "error");
        return;
      }
      const firstLine = text.trim().split("\n")[0].slice(0, 60);
      onAddNote({
        title: titleSeed || firstLine || "剪贴板片段",
        content: text,
        category: "剪贴板",
        is_snippet: 0,
        is_pinned: 0,
      });
    } catch {
      onNotify?.("读取剪贴板失败，请检查浏览器权限", "error");
    }
  };

  if (taskVerb) {
    const hasTitle = taskVerb.title.length > 0;
    searchResults.push({
      id: "verb-task",
      title: hasTitle ? `新建任务：${taskVerb.title}` : "新建任务（继续输入标题）",
      subtitle: hasTitle
        ? `优先级 ${priorityLabels[taskVerb.priority]} · 状态 待办 · 回车创建`
        : "例如：t 优化登录页 !high",
      icon: <CheckSquare className="w-4 h-4 text-emerald-400" />,
      disabled: !hasTitle,
      action: () => {
        if (!hasTitle) return;
        void onAddTask({
          title: taskVerb.title,
          priority: taskVerb.priority,
          status: "todo",
        });
      },
    });
  } else if (pinVerb) {
    const hasTitle = pinVerb.title.length > 0;
    searchResults.push({
      id: "verb-pin",
      title: hasTitle ? `钉为今日 3 件：${pinVerb.title}` : "钉为今日 3 件（继续输入标题）",
      subtitle: hasTitle
        ? "写入今日固定 3 件 · 回车创建"
        : "例如：d 写完本周复盘；今日已满 3 件时会被拒绝",
      icon: <Pin className="w-4 h-4 text-amber-400" />,
      disabled: !hasTitle,
      action: () => {
        if (!hasTitle) return;
        void onAddTask({
          title: pinVerb.title,
          priority: "high",
          status: "todo",
          pinned_date: todayKey(),
        });
      },
    });
  } else if (researchVerb) {
    const hasQuestion = researchVerb.question.length > 0;
    searchResults.push({
      id: "verb-research",
      title: hasQuestion ? `记一条调研：${researchVerb.question}` : "记一条调研（继续输入问题）",
      subtitle: hasQuestion ? "裁决默认「待定」· 回车保存" : "例如：r 哪家对象存储更适合小站",
      icon: <Telescope className="w-4 h-4 text-violet-400" />,
      disabled: !hasQuestion || !onCreateResearch,
      action: () => {
        if (!hasQuestion || !onCreateResearch) return;
        void onCreateResearch({ question: researchVerb.question, verdict: "pending" });
      },
    });
  } else if (noteVerb) {
    searchResults.push({
      id: "verb-note",
      title: noteVerb.title ? `保存剪贴板片段：${noteVerb.title}` : "保存剪贴板为速记",
      subtitle: "读取当前剪贴板文本，写入「剪贴板」分类 · 回车保存",
      icon: <ClipboardPaste className="w-4 h-4 text-violet-400" />,
      action: () => {
        void saveClipboardNote(noteVerb.title);
      },
    });
  } else if (!q) {
    searchResults.push(...defaultActions);
  } else {
    defaultActions.forEach((a) => {
      if (a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)) {
        searchResults.push(a);
      }
    });

    // 一句话工作流：AI 拆解任务 / 快速收进收件箱
    searchResults.push({
      id: "ai-breakdown",
      title: `AI 拆解为任务：${trimmed.slice(0, 32)}`,
      subtitle: "调用已配置的模型，生成多条带优先级的 Kanban 任务",
      icon: <Sparkles className="w-4 h-4 text-violet-400" />,
      action: () => {
        void (async () => {
          try {
            const items = await getDataAdapter().ai.breakdown(trimmed);
            for (const item of items) {
              await onAddTask({
                title: item.title,
                description: item.description,
                priority: item.priority,
                status: "todo",
              });
            }
            onNotify?.(`AI 已生成 ${items.length} 条任务`);
          } catch (error) {
            onNotify?.(error instanceof Error ? error.message : "AI 拆解失败", "error");
          }
        })();
      },
    });

    searchResults.push({
      id: "inbox-capture",
      title: `收进收件箱：${trimmed.slice(0, 32)}`,
      subtitle: "自动识别链接 / 代码 / 文本，稍后再归档",
      icon: <Inbox className="w-4 h-4 text-amber-400" />,
      action: () => {
        void getDataAdapter()
          .inbox.create(trimmed)
          .then(() => onNotify?.("已收进收件箱"))
          .catch((error: unknown) =>
            onNotify?.(error instanceof Error ? error.message : "收进收件箱失败", "error")
          );
      },
    });

    const remoteFresh = remote && remote.q === trimmed ? remote : null;
    const bookmarkMatches = remoteFresh
      ? remoteFresh.bookmarks
      : bookmarks.filter(
          (bm) =>
            bm.title.toLowerCase().includes(q) ||
            bm.url.toLowerCase().includes(q) ||
            bm.category.toLowerCase().includes(q)
        );
    bookmarkMatches.forEach((bm) => {
      searchResults.push({
        id: `bm-${bm.id}`,
        title: bm.title,
        subtitle: `${bm.category} • ${bm.url}`,
        icon: <ExternalLink className="w-4 h-4 text-blue-400" />,
        kind: "bookmark",
        action: () => {
          if (onOpenBookmark) onOpenBookmark(bm);
          else window.open(bm.url, "_blank");
        },
      });
    });

    projects.forEach((proj) => {
      if (proj.name.toLowerCase().includes(q) || proj.path.toLowerCase().includes(q)) {
        const currentIde = projectIde[proj.id] ?? proj.ide ?? "Cursor";
        searchResults.push({
          id: `proj-${proj.id}`,
          title: `打开工程：${proj.name}`,
          subtitle: `${currentIde} · 按 Tab 切换打开方式 · ${proj.path}`,
          icon: <FolderGit2 className="w-4 h-4 text-amber-400" />,
          kind: "project",
          projectId: proj.id,
          action: () => onOpenProject(proj, currentIde),
        });
      }
    });

    const noteMatches = remoteFresh
      ? remoteFresh.notes
      : notes.filter(
          (note) =>
            note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q)
        );
    noteMatches.forEach((note) => {
      searchResults.push({
        id: `note-${note.id}`,
        title: note.title,
        subtitle: `笔记/片段 • ${note.category}`,
        icon: <FileCode2 className="w-4 h-4 text-violet-400" />,
        kind: "note",
        action: () => {
          if (onOpenDetail) onOpenDetail({ kind: "note", item: note });
          else onNavigateTab("notes");
        },
      });
    });

    tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) {
        searchResults.push({
          id: `task-${t.id}`,
          title: t.title,
          subtitle: `任务 • ${statusLabels[t.status] ?? t.status} • ${priorityLabels[t.priority] ?? t.priority}`,
          icon: <CheckSquare className="w-4 h-4 text-emerald-400" />,
          kind: "task",
          action: () => {
            if (onOpenDetail) onOpenDetail({ kind: "task", item: t });
            else onNavigateTab("kanban");
          },
        });
      }
    });
  }

  const activate = (item: CommandItem) => {
    if (item.disabled) return;
    item.action();
    onClose();
  };

  const handleKeyNavigation = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(searchResults.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + searchResults.length) % Math.max(searchResults.length, 1));
    } else if (e.key === "Tab") {
      const selected = searchResults[selectedIndex];
      if (selected?.kind === "project" && selected.projectId != null) {
        e.preventDefault();
        const proj = projects.find((p) => p.id === selected.projectId);
        if (!proj) return;
        const current = projectIde[proj.id] ?? proj.ide ?? "Cursor";
        const index = IDE_ORDER.findIndex(
          (ide) => ide.toLowerCase() === current.toLowerCase()
        );
        const next = IDE_ORDER[(index + 1) % IDE_ORDER.length];
        setProjectIde((prev) => ({ ...prev, [proj.id]: next }));
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = searchResults[selectedIndex];
      if (selected) activate(selected);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: "spring", stiffness: 450, damping: 32 }}
            className="relative w-full max-w-xl glass-panel rounded-2xl overflow-hidden border border-line shadow-[0_30px_70px_var(--shadow-stronger)] flex flex-col max-h-[72vh] z-10"
          >
            {/* Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line-subtle bg-surface-1">
              <Search className="w-4 h-4 text-fg-subtle" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyNavigation}
                placeholder="搜索应用、书签、速记，或输入 t / n 执行指令……"
                className="w-full bg-transparent text-xs text-fg-strong placeholder:text-fg-subtle outline-none"
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-3 text-fg-muted border border-line">
                ESC
              </span>
            </div>

            {/* Result list */}
            <div className="overflow-y-auto p-2 divide-y divide-line-subtle">
              {searchResults.length === 0 ? (
                <div className="py-12 text-center text-xs text-fg-subtle">
                  无相关搜索匹配
                </div>
              ) : (
                searchResults.map((item, index) => {
                  const isSelected = index === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      onClick={() => activate(item)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      disabled={item.disabled}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all ${
                        item.disabled
                          ? "opacity-60 cursor-default"
                          : isSelected
                            ? "bg-surface-3 border border-line text-fg-strong"
                            : "text-fg hover:bg-surface-1 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-surface-2 border border-line-subtle">
                          {item.icon}
                        </div>
                        <div className="truncate">
                          <div className="text-xs font-medium text-fg-strong truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-fg-subtle truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      {isSelected && !item.disabled && (
                        <div className="flex items-center gap-1 text-[10px] bg-surface-3 px-1.5 py-0.5 rounded text-fg-muted shrink-0">
                          <span>回车执行</span>
                          <ArrowRight className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-line-subtle bg-overlay-soft flex items-center justify-between text-[11px] text-fg-subtle">
              <div className="flex flex-wrap items-center gap-3">
                <span>↑↓ 切换</span>
                <span className="inline-flex items-center gap-1">
                  <CornerDownLeft className="w-3 h-3" />
                  执行
                </span>
                <span className="hidden sm:inline">选中项目按 Tab 切 IDE</span>
                <span className="hidden md:inline text-fg-faint">
                  t 任务 · d 钉今日 · r 调研 · n 剪贴板
                </span>
              </div>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-blue-400" />
                FTS5 全库检索
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
