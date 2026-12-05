"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  CheckSquare,
  FileCode2,
  ExternalLink,
  FolderGit2,
  Copy,
  Trash2,
  CheckCircle2,
  Play,
  Code,
  Terminal,
  Pin,
} from "lucide-react";
import {
  Bookmark,
  DetailItem,
  Note,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/types/workbench";
import { MarkdownContent } from "@/components/MarkdownContent";

interface ItemDetailDrawerProps {
  detail: DetailItem | null;
  onClose: () => void;
  onUpdateTask: (data: Partial<Task> & { id: number }) => void;
  onUpdateNote: (data: Partial<Note> & { id: number }) => void;
  onDeleteTask: (id: number) => void;
  onDeleteNote: (id: number) => void;
  onDeleteBookmark: (id: number) => void;
  onDeleteProject: (id: number) => void;
  onOpenBookmark: (bm: Bookmark) => void;
  onOpenProject: (proj: Project, app?: string) => void;
  onCopy: (text: string) => void;
}

const kindMeta = {
  task: { label: "任务", icon: CheckSquare, accent: "text-emerald-400" },
  note: { label: "速记 / 片段", icon: FileCode2, accent: "text-violet-400" },
  bookmark: { label: "书签", icon: ExternalLink, accent: "text-blue-400" },
  project: { label: "本地工程", icon: FolderGit2, accent: "text-amber-400" },
} as const;

const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "待办" },
  { value: "in_progress", label: "进行中" },
  { value: "done", label: "已完成" },
];

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: "low", label: "低" },
  { value: "medium", label: "普通" },
  { value: "high", label: "高" },
  { value: "urgent", label: "紧急" },
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-line-subtle last:border-0">
      <span className="text-[11px] text-fg-subtle shrink-0 pt-0.5">{label}</span>
      <div className="text-xs text-fg text-right min-w-0 break-words">{children}</div>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  tone = "default",
}: {
  children: React.ReactNode;
  onClick: () => void;
  tone?: "default" | "danger" | "primary";
}) {
  const tones = {
    default: "bg-surface-1 hover:bg-surface-3 text-fg border-line-subtle",
    primary: "bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border-blue-500/30",
    danger: "bg-surface-1 hover:bg-red-500/20 text-fg-subtle hover:text-red-400 border-line-subtle",
  };
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-xl border text-[11px] font-medium active:scale-95 transition-all inline-flex items-center gap-1.5 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

export function ItemDetailDrawer({
  detail,
  onClose,
  onUpdateTask,
  onUpdateNote,
  onDeleteTask,
  onDeleteNote,
  onDeleteBookmark,
  onDeleteProject,
  onOpenBookmark,
  onOpenProject,
  onCopy,
}: ItemDetailDrawerProps) {
  useEffect(() => {
    if (!detail) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, onClose]);

  const meta = detail ? kindMeta[detail.kind] : null;
  const Icon = meta?.icon;

  return (
    <AnimatePresence>
      {detail && meta && Icon && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.aside
            initial={{ opacity: 0, x: 40, y: 20 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 40, y: 20 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="relative z-10 w-full sm:max-w-md h-[90vh] sm:h-full glass-panel sm:rounded-none rounded-t-3xl border-l border-line shadow-2xl flex flex-col"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line-subtle">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`p-2 rounded-xl bg-surface-2 border border-line-subtle ${meta.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-fg-subtle">
                    {meta.label}
                  </div>
                  <h3 className="text-sm font-semibold text-fg-strong truncate">
                    {"title" in detail.item
                      ? detail.item.title
                      : "name" in detail.item
                        ? detail.item.name
                        : "详情"}
                  </h3>
                </div>
              </div>
              <button
                onClick={onClose}
                title="关闭"
                className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 text-fg-subtle hover:text-fg-strong active:scale-90 transition-all shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {detail.kind === "task" && (
                <TaskDetail
                  task={detail.item}
                  onUpdate={(data) => onUpdateTask({ id: detail.item.id, ...data })}
                  onDelete={() => {
                    onDeleteTask(detail.item.id);
                    onClose();
                  }}
                  onCopy={onCopy}
                />
              )}

              {detail.kind === "note" && (
                <NoteDetail
                  note={detail.item}
                  onUpdate={(data) => onUpdateNote({ id: detail.item.id, ...data })}
                  onDelete={() => {
                    onDeleteNote(detail.item.id);
                    onClose();
                  }}
                  onCopy={onCopy}
                />
              )}

              {detail.kind === "bookmark" && (
                <BookmarkDetail
                  bookmark={detail.item}
                  onOpen={() => onOpenBookmark(detail.item)}
                  onDelete={() => {
                    onDeleteBookmark(detail.item.id);
                    onClose();
                  }}
                  onCopy={onCopy}
                />
              )}

              {detail.kind === "project" && (
                <ProjectDetail
                  project={detail.item}
                  onOpen={(app) => onOpenProject(detail.item, app)}
                  onDelete={() => {
                    onDeleteProject(detail.item.id);
                    onClose();
                  }}
                  onCopy={onCopy}
                />
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function TaskDetail({
  task,
  onUpdate,
  onDelete,
  onCopy,
}: {
  task: Task;
  onUpdate: (data: Partial<Task>) => void;
  onDelete: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <div className="space-y-5">
      <section>
        <div className="text-[11px] text-fg-subtle mb-2">状态</div>
        <div className="flex items-center gap-2">
          {statusOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => onUpdate({ status: option.value })}
              className={`flex-1 px-2 py-1.5 rounded-xl text-[11px] font-medium border transition-all ${
                task.status === option.value
                  ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                  : "bg-surface-1 text-fg-muted border-line-subtle hover:text-fg"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="text-[11px] text-fg-subtle mb-2">优先级</div>
        <div className="flex items-center gap-2">
          {priorityOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => onUpdate({ priority: option.value })}
              className={`flex-1 px-2 py-1.5 rounded-xl text-[11px] font-medium border transition-all ${
                task.priority === option.value
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  : "bg-surface-1 text-fg-muted border-line-subtle hover:text-fg"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="text-[11px] text-fg-subtle mb-2">截止日期</div>
        <input
          type="date"
          value={task.due_date ? task.due_date.slice(0, 10) : ""}
          onChange={(event) => onUpdate({ due_date: event.target.value || null })}
          className="w-full bg-surface-1 border border-line-subtle focus:border-line-strong rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
        />
      </section>

      <div className="rounded-2xl bg-surface-1 border border-line-subtle px-4 py-1">
        <Row label="标签">
          {task.tags ? task.tags : <span className="text-fg-subtle">—</span>}
        </Row>
        <Row label="描述">
          <span className="whitespace-pre-wrap leading-relaxed">
            {task.description || <span className="text-fg-subtle">—</span>}
          </span>
        </Row>
        <Row label="创建于">
          <span className="font-mono text-fg-muted">{task.created_at}</span>
        </Row>
        <Row label="更新于">
          <span className="font-mono text-fg-muted">{task.updated_at}</span>
        </Row>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <ActionButton onClick={() => onCopy(task.title)}>
          <Copy className="w-3.5 h-3.5" />
          复制标题
        </ActionButton>
        <ActionButton tone="danger" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
          删除任务
        </ActionButton>
      </div>
    </div>
  );
}

function NoteDetail({
  note,
  onUpdate,
  onDelete,
  onCopy,
}: {
  note: Note;
  onUpdate: (data: Partial<Note>) => void;
  onDelete: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted">
          {note.category}
        </span>
        {note.is_snippet === 1 && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-mono">
            {note.language}
          </span>
        )}
        <button
          onClick={() => onUpdate({ is_pinned: note.is_pinned === 1 ? 0 : 1 })}
          className={`ml-auto px-2 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 border transition-all ${
            note.is_pinned === 1
              ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
              : "bg-surface-1 text-fg-muted border-line-subtle"
          }`}
        >
          <Pin className="w-3 h-3" />
          {note.is_pinned === 1 ? "已置顶" : "置顶"}
        </button>
      </div>

      <div className="rounded-2xl bg-code border border-line-subtle p-4 max-h-[45vh] overflow-y-auto">
        {note.is_snippet === 1 ? (
          <pre className="font-mono text-xs text-fg whitespace-pre-wrap leading-relaxed select-text">
            <code>{note.content}</code>
          </pre>
        ) : (
          <MarkdownContent content={note.content} />
        )}
      </div>

      <div className="flex items-center gap-2">
        <ActionButton onClick={() => onCopy(note.content)}>
          <Copy className="w-3.5 h-3.5" />
          复制内容
        </ActionButton>
        <ActionButton tone="danger" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
          删除笔记
        </ActionButton>
      </div>
    </div>
  );
}

function BookmarkDetail({
  bookmark,
  onOpen,
  onDelete,
  onCopy,
}: {
  bookmark: Bookmark;
  onOpen: () => void;
  onDelete: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-surface-1 border border-line-subtle px-4 py-1">
        <Row label="网址">
          <span className="font-mono text-[11px] break-all">{bookmark.url}</span>
        </Row>
        <Row label="分类">{bookmark.category || "常用"}</Row>
        <Row label="访问次数">
          <span className="num-tabular">{bookmark.clicks}</span>
        </Row>
        <Row label="创建于">
          <span className="font-mono text-fg-muted">{bookmark.created_at}</span>
        </Row>
      </div>

      <div className="flex items-center gap-2">
        <ActionButton tone="primary" onClick={onOpen}>
          <ExternalLink className="w-3.5 h-3.5" />
          打开网址
        </ActionButton>
        <ActionButton onClick={() => onCopy(bookmark.url)}>
          <Copy className="w-3.5 h-3.5" />
          复制链接
        </ActionButton>
        <ActionButton tone="danger" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
          删除
        </ActionButton>
      </div>
    </div>
  );
}

function ProjectDetail({
  project,
  onOpen,
  onDelete,
  onCopy,
}: {
  project: Project;
  onOpen: (app?: string) => void;
  onDelete: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <div className="space-y-4">
      {project.description && (
        <p className="text-xs text-fg-muted leading-relaxed">{project.description}</p>
      )}

      <div className="rounded-2xl bg-surface-1 border border-line-subtle px-4 py-1">
        <Row label="路径">
          <span className="font-mono text-[11px] break-all">{project.path}</span>
        </Row>
        <Row label="类型">{project.category || "通用"}</Row>
        <Row label="首选 IDE">{project.ide || "Cursor"}</Row>
        <Row label="目录状态">
          {project.exists === false ? (
            <span className="text-red-400">路径未找到</span>
          ) : (
            <span className="text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> 可访问
            </span>
          )}
        </Row>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ActionButton tone="primary" onClick={() => onOpen("Cursor")}>
          <Play className="w-3 h-3 fill-current" />
          Cursor
        </ActionButton>
        <ActionButton onClick={() => onOpen("VSCode")}>
          <Code className="w-3.5 h-3.5" />
          VS Code
        </ActionButton>
        <ActionButton onClick={() => onOpen("Terminal")}>
          <Terminal className="w-3.5 h-3.5" />
          终端
        </ActionButton>
        <ActionButton onClick={() => onCopy(project.path)}>
          <Copy className="w-3.5 h-3.5" />
          复制路径
        </ActionButton>
        <ActionButton tone="danger" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
          删除
        </ActionButton>
      </div>
    </div>
  );
}
