"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  FileCode2,
  Plus,
  Trash2,
  Pin,
  PinOff,
  Copy,
  Check,
  Search,
  Code2,
  FileText,
  PanelRight,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Note, NewNoteInput, DetailItem } from "@/types/workbench";
import { MarkdownContent } from "@/components/MarkdownContent";
import { getDataAdapter } from "@/lib/data-adapter";

interface NotesViewProps {
  notes: Note[];
  onAddNote: (data: NewNoteInput) => void;
  onUpdateNote: (data: Partial<Note> & { id: number }) => void;
  onDeleteNote: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
}

export function NotesView({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onOpenDetail,
}: NotesViewProps) {
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(
    notes.length > 0 ? notes[0].id : null
  );
  const [filterType, setFilterType] = useState<"all" | "snippets" | "pinned">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState("速记");
  const [isSnippet, setIsSnippet] = useState(false);
  const [newLanguage, setNewLanguage] = useState("bash");
  const [aiBusy, setAiBusy] = useState<"explain" | "comment" | "convert" | null>(null);
  const [aiOutput, setAiOutput] = useState<{ label: string; text: string } | null>(null);
  const [convertLanguage, setConvertLanguage] = useState("TypeScript");

  const selectedNote = notes.find((n) => n.id === selectedNoteId) || notes[0];

  const runNoteAI = async (action: "explain" | "comment" | "convert") => {
    if (!selectedNote || aiBusy) return;
    setAiBusy(action);
    try {
      const text = await getDataAdapter().ai.note(
        action,
        selectedNote.content,
        action === "convert" ? convertLanguage : undefined
      );
      setAiOutput({
        label: action === "explain" ? "代码解释" : action === "comment" ? "注释版本" : `转换为 ${convertLanguage}`,
        text,
      });
    } catch (error) {
      setAiOutput({
        label: "AI 调用失败",
        text: error instanceof Error ? error.message : "请先在「工作区 → 设置」配置 AI 服务",
      });
    } finally {
      setAiBusy(null);
    }
  };

  const filteredNotes = notes.filter((n) => {
    if (filterType === "snippets" && n.is_snippet !== 1) return false;
    if (filterType === "pinned" && n.is_pinned !== 1) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    onAddNote({
      title: newTitle.trim(),
      content: newContent,
      category: newCategory.trim() || "速记",
      is_snippet: isSnippet ? 1 : 0,
      language: isSnippet ? newLanguage : "markdown",
      is_pinned: 0,
    });

    setNewTitle("");
    setNewContent("");
    setIsSnippet(false);
    setIsAddModalOpen(false);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
            <FileCode2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">速记与代码片段</h2>
            <p className="text-xs text-fg-muted">沉淀技术灵感、Mac 命令与高频代码备忘</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索笔记或代码……"
              className="w-full bg-surface-1 border border-line-subtle focus:border-line-strong rounded-xl pl-9 pr-3 py-1.5 text-xs text-fg-strong placeholder:text-fg-subtle outline-none transition-all"
            />
          </div>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建笔记</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilterType("all")}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium active:scale-95 transition-all ${
            filterType === "all"
              ? "bg-surface-3 text-fg-strong border border-line-strong"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          全部 ({notes.length})
        </button>
        <button
          onClick={() => setFilterType("snippets")}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 ${
            filterType === "snippets"
              ? "bg-surface-3 text-fg-strong border border-line-strong"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>代码片段 ({notes.filter((n) => n.is_snippet === 1).length})</span>
        </button>
        <button
          onClick={() => setFilterType("pinned")}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 ${
            filterType === "pinned"
              ? "bg-surface-3 text-fg-strong border border-line-strong"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
          <span>置顶 ({notes.filter((n) => n.is_pinned === 1).length})</span>
        </button>
      </div>

      {/* Split View: Left List, Right Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[550px]">
        {/* Left Column (List) */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-3 space-y-2 overflow-y-auto max-h-[600px]">
          {filteredNotes.length === 0 ? (
            <div className="py-16 text-center text-xs text-fg-subtle">
              没有找到相关笔记
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isSelected = selectedNote?.id === note.id;
              return (
                <div
                  key={note.id}
                  onClick={() => setSelectedNoteId(note.id)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all border ${
                    isSelected
                      ? "bg-surface-3 border-line-strong shadow-md"
                      : "bg-surface-1 border-line-subtle hover:bg-surface-2 hover:border-line"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {note.is_snippet === 1 ? (
                        <Code2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      )}
                      <h4 className="text-xs font-semibold text-fg-strong truncate">
                        {note.title}
                      </h4>
                    </div>

                    {note.is_pinned === 1 && (
                      <Pin className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                    )}
                  </div>

                  <p className="text-[11px] text-fg-subtle line-clamp-2 mt-1.5 font-mono">
                    {note.content}
                  </p>

                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-line-subtle text-[10px] text-fg-subtle">
                    <span>{note.category}</span>
                    {note.language && (
                      <span className="font-mono text-violet-400/80">
                        {note.language}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column (Viewer / Detail) */}
        <div className="lg:col-span-7 glass-card rounded-3xl p-6 flex flex-col justify-between">
          {selectedNote ? (
            <div className="space-y-4 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-line-subtle">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-3 text-fg-muted">
                      {selectedNote.category}
                    </span>
                    {selectedNote.is_snippet === 1 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-mono">
                        {selectedNote.language}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-fg-strong mt-1.5">
                    {selectedNote.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      onUpdateNote({
                        id: selectedNote.id,
                        is_pinned: selectedNote.is_pinned === 1 ? 0 : 1,
                      })
                    }
                    title={selectedNote.is_pinned === 1 ? "取消置顶" : "置顶笔记"}
                    className="p-2 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-amber-400 active:scale-95 transition-all"
                  >
                    {selectedNote.is_pinned === 1 ? (
                      <Pin className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ) : (
                      <PinOff className="w-4 h-4" />
                    )}
                  </button>

                  {onOpenDetail && (
                    <button
                      onClick={() => onOpenDetail({ kind: "note", item: selectedNote })}
                      title="打开详情抽屉"
                      className="p-2 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong active:scale-95 transition-all"
                    >
                      <PanelRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    onClick={() => handleCopy(selectedNote.content)}
                    className="p-2 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong active:scale-95 transition-all flex items-center gap-1.5 text-xs"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-400 text-xs">已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span className="text-xs">复制</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => onDeleteNote(selectedNote.id)}
                    title="删除笔记"
                    className="p-2 rounded-xl bg-surface-1 hover:bg-red-500/20 text-fg-subtle hover:text-red-400 active:scale-95 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => void runNoteAI("explain")}
                  disabled={aiBusy !== null}
                  className="px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/25 text-[10px] font-medium active:scale-95 transition-all inline-flex items-center gap-1 disabled:opacity-60"
                >
                  {aiBusy === "explain" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  AI 解释
                </button>
                <button
                  onClick={() => void runNoteAI("comment")}
                  disabled={aiBusy !== null}
                  className="px-2.5 py-1 rounded-lg bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong border border-line-subtle text-[10px] font-medium active:scale-95 transition-all inline-flex items-center gap-1 disabled:opacity-60"
                >
                  {aiBusy === "comment" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Code2 className="w-3 h-3" />}
                  AI 加注释
                </button>
                <select
                  value={convertLanguage}
                  onChange={(event) => setConvertLanguage(event.target.value)}
                  className="px-2 py-1 rounded-lg bg-surface-1 border border-line-subtle text-[10px] text-fg-muted outline-none"
                >
                  <option value="TypeScript">TypeScript</option>
                  <option value="Python">Python</option>
                  <option value="Go">Go</option>
                  <option value="Rust">Rust</option>
                </select>
                <button
                  onClick={() => void runNoteAI("convert")}
                  disabled={aiBusy !== null}
                  className="px-2.5 py-1 rounded-lg bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong border border-line-subtle text-[10px] font-medium active:scale-95 transition-all inline-flex items-center gap-1 disabled:opacity-60"
                >
                  {aiBusy === "convert" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  AI 转换
                </button>
              </div>

              {aiOutput && (
                <div className="p-3 rounded-xl bg-violet-500/5 border border-violet-500/20 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-violet-300">
                    <span>{aiOutput.label}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigator.clipboard.writeText(aiOutput.text)}
                        className="hover:text-fg-strong transition-colors"
                      >
                        复制
                      </button>
                      <button
                        onClick={() => setAiOutput(null)}
                        className="hover:text-fg-strong transition-colors"
                      >
                        关闭
                      </button>
                    </div>
                  </div>
                  <pre className="text-[11px] text-fg whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto font-mono">
                    {aiOutput.text}
                  </pre>
                </div>
              )}

              <div className="flex-1 p-4 rounded-2xl bg-code border border-line-subtle overflow-y-auto max-h-[420px]">
                {selectedNote.is_snippet === 1 ? (
                  <pre className="font-mono text-xs text-fg whitespace-pre-wrap leading-relaxed select-text">
                    <code>{selectedNote.content}</code>
                  </pre>
                ) : (
                  <MarkdownContent content={selectedNote.content} />
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-fg-subtle">
              选择左侧笔记以查看内容
            </div>
          )}
        </div>
      </div>

      {/* Add Note Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddModalOpen(false)}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-lg glass-panel p-6 rounded-3xl border border-line shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-fg-strong mb-4">
              新建速记与代码片段
            </h3>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  标题
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：Git 清理本地已删除分支命令"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    分类
                  </label>
                  <input
                    type="text"
                    placeholder="速记 / 终端 / 架构 / 提示词"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    类型
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSnippet(false)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                        !isSnippet
                          ? "bg-surface-3 text-fg-strong border border-line-strong"
                          : "bg-surface-1 text-fg-subtle"
                      }`}
                    >
                      普通速记
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSnippet(true)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                        isSnippet
                          ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                          : "bg-surface-1 text-fg-subtle"
                      }`}
                    >
                      代码片段
                    </button>
                  </div>
                </div>
              </div>

              {isSnippet && (
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    编程语言语法
                  </label>
                  <select
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    className="w-full bg-surface-solid border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  >
                    <option value="bash">Bash / Shell 脚本</option>
                    <option value="typescript">TypeScript</option>
                    <option value="javascript">JavaScript</option>
                    <option value="python">Python</option>
                    <option value="sql">SQL</option>
                    <option value="json">JSON</option>
                    <option value="markdown">Markdown</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  内容（支持 Markdown / 代码）
                </label>
                <textarea
                  rows={6}
                  required
                  placeholder="在此输入内容或粘贴代码片段……"
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong font-mono outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20"
                >
                  保存笔记
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
