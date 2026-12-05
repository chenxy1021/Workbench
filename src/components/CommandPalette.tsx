"use client";

import React, { useState, useEffect, useRef } from "react";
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
} from "lucide-react";
import { Bookmark, Task, Note, Project, NavTab } from "@/types/workbench";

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

interface CommandPaletteProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onNavigateTab: (tab: NavTab) => void;
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  onOpenProject: (proj: Project) => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  action: () => void;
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
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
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

  const defaultActions: CommandItem[] = [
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

  const q = query.trim().toLowerCase();
  const searchResults: CommandItem[] = [];

  if (!q) {
    searchResults.push(...defaultActions);
  } else {
    defaultActions.forEach((a) => {
      if (a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)) {
        searchResults.push(a);
      }
    });

    bookmarks.forEach((bm) => {
      if (bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q) || bm.category.toLowerCase().includes(q)) {
        searchResults.push({
          id: `bm-${bm.id}`,
          title: bm.title,
          subtitle: `${bm.category} • ${bm.url}`,
          icon: <ExternalLink className="w-4 h-4 text-blue-400" />,
          action: () => window.open(bm.url, "_blank"),
        });
      }
    });

    projects.forEach((proj) => {
      if (proj.name.toLowerCase().includes(q) || proj.path.toLowerCase().includes(q)) {
        searchResults.push({
          id: `proj-${proj.id}`,
          title: `打开工程：${proj.name}`,
          subtitle: `${proj.ide} • ${proj.path}`,
          icon: <FolderGit2 className="w-4 h-4 text-amber-400" />,
          action: () => onOpenProject(proj),
        });
      }
    });

    notes.forEach((note) => {
      if (note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q)) {
        searchResults.push({
          id: `note-${note.id}`,
          title: note.title,
          subtitle: `笔记/片段 • ${note.category}`,
          icon: <FileCode2 className="w-4 h-4 text-violet-400" />,
          action: () => onNavigateTab("notes"),
        });
      }
    });

    tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) {
        searchResults.push({
          id: `task-${t.id}`,
          title: t.title,
          subtitle: `任务 • ${statusLabels[t.status] ?? t.status} • ${priorityLabels[t.priority] ?? t.priority}`,
          icon: <CheckSquare className="w-4 h-4 text-emerald-400" />,
          action: () => onNavigateTab("kanban"),
        });
      }
    });
  }

  const handleKeyNavigation = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(searchResults.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + searchResults.length) % Math.max(searchResults.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (searchResults[selectedIndex]) {
        searchResults[selectedIndex].action();
        onClose();
      }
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
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: "spring", stiffness: 450, damping: 32 }}
            className="relative w-full max-w-xl glass-panel rounded-2xl overflow-hidden border border-white/15 shadow-[0_30px_70px_rgba(0,0,0,0.85)] flex flex-col max-h-[72vh] z-10"
          >
            {/* Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-white/[0.02]">
              <Search className="w-4 h-4 text-white/40" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyNavigation}
                placeholder="搜索应用、书签、速记或执行指令……"
                className="w-full bg-transparent text-xs text-white placeholder-white/30 outline-none"
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/50 border border-white/10">
                ESC
              </span>
            </div>

            {/* Result list */}
            <div className="overflow-y-auto p-2 divide-y divide-white/[0.03]">
              {searchResults.length === 0 ? (
                <div className="py-12 text-center text-xs text-white/40">
                  无相关搜索匹配
                </div>
              ) : (
                searchResults.map((item, index) => {
                  const isSelected = index === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        item.action();
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all ${
                        isSelected
                          ? "bg-white/[0.1] border border-white/15 text-white"
                          : "text-white/70 hover:bg-white/[0.04] border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-white/[0.05] border border-white/[0.08]">
                          {item.icon}
                        </div>
                        <div className="truncate">
                          <div className="text-xs font-medium text-white/90 truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-white/40 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="flex items-center gap-1 text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-white/60 shrink-0">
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
            <div className="px-4 py-2 border-t border-white/[0.06] bg-black/40 flex items-center justify-between text-[11px] text-white/40">
              <div className="flex items-center gap-3">
                <span>↑↓ 切换</span>
                <span>回车选择</span>
              </div>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-blue-400" />
全局搜索
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
