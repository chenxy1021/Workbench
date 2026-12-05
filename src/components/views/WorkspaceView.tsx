"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  FolderGit2,
  Sparkles,
  Plus,
  Play,
  Terminal,
  Copy,
  Check,
  Trash2,
  FolderOpen,
  Code,
} from "lucide-react";
import { Project, AIPrompt } from "@/types/workbench";

interface WorkspaceViewProps {
  projects: Project[];
  prompts: AIPrompt[];
  onOpenProject: (proj: Project, app?: string) => void;
  onAddProject: (data: any) => void;
  onDeleteProject: (id: number) => void;
  onAddPrompt: (data: any) => void;
  onDeletePrompt: (id: number) => void;
}

export function WorkspaceView({
  projects,
  prompts,
  onOpenProject,
  onAddProject,
  onDeleteProject,
  onAddPrompt,
  onDeletePrompt,
}: WorkspaceViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<"projects" | "prompts">("projects");
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const [isAddPromptOpen, setIsAddPromptOpen] = useState(false);
  const [copiedPromptId, setCopiedPromptId] = useState<number | null>(null);

  const [projName, setProjName] = useState("");
  const [projPath, setProjPath] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projCategory, setProjCategory] = useState("Frontend");
  const [projIde, setProjIde] = useState("Cursor");

  const [promptTitle, setPromptTitle] = useState("");
  const [promptContent, setPromptContent] = useState("");
  const [promptCategory, setPromptCategory] = useState("开发");
  const [promptTags, setPromptTags] = useState("");

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim() || !projPath.trim()) return;

    onAddProject({
      name: projName.trim(),
      path: projPath.trim(),
      description: projDesc.trim(),
      category: projCategory.trim(),
      ide: projIde,
    });

    setProjName("");
    setProjPath("");
    setProjDesc("");
    setIsAddProjectOpen(false);
  };

  const handleCreatePrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptTitle.trim() || !promptContent.trim()) return;

    onAddPrompt({
      title: promptTitle.trim(),
      prompt: promptContent.trim(),
      category: promptCategory.trim() || "通用",
      tags: promptTags.trim(),
    });

    setPromptTitle("");
    setPromptContent("");
    setPromptTags("");
    setIsAddPromptOpen(false);
  };

  const handleCopyPrompt = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <FolderGit2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white/95">项目与 AI 工作区</h2>
            <p className="text-xs text-white/50">本地开发工作空间一键唤起与精选提示词库</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeSubTab === "projects" ? (
            <button
              onClick={() => setIsAddProjectOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>添加工程</span>
            </button>
          ) : (
            <button
              onClick={() => setIsAddPromptOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建提示词</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveSubTab("projects")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            activeSubTab === "projects"
              ? "bg-white/[0.12] text-white border border-white/20 shadow-sm"
              : "bg-white/[0.03] text-white/50 hover:text-white/80"
          }`}
        >
          <FolderGit2 className="w-4 h-4 text-cyan-400" />
          <span>本地开发项目 ({projects.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab("prompts")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            activeSubTab === "prompts"
              ? "bg-white/[0.12] text-white border border-white/20 shadow-sm"
              : "bg-white/[0.03] text-white/50 hover:text-white/80"
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>AI 提示词模板库 ({prompts.length})</span>
        </button>
      </div>

      {/* Content Area */}
      {activeSubTab === "projects" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => (
            <motion.div
              key={proj.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4 group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        proj.exists !== false ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" : "bg-red-400"
                      }`}
                    />
                    <h3 className="text-sm font-semibold text-white/95">
                      {proj.name}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-white/50">
                      {proj.category || "通用"}
                    </span>
                  </div>

                  <button
                    onClick={() => onDeleteProject(proj.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-white/30 hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-lg transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {proj.description && (
                  <p className="text-xs text-white/50 mt-1.5 line-clamp-2">
                    {proj.description}
                  </p>
                )}

                <div className="p-2.5 rounded-xl bg-black/30 border border-white/[0.04] mt-3 font-mono text-[11px] text-white/60 truncate flex items-center justify-between">
                  <span className="truncate">{proj.path}</span>
                  {proj.exists === false && (
                    <span className="text-[10px] text-red-400 shrink-0 ml-2">路径未找到</span>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-3 border-t border-white/[0.04] flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onOpenProject(proj, "Cursor")}
                  className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-500/30 text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Cursor 打开</span>
                </button>

                <button
                  onClick={() => onOpenProject(proj, "VSCode")}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/70 border border-white/[0.08] text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Code className="w-3 h-3" />
                  <span>VS Code 打开</span>
                </button>

                <button
                  onClick={() => onOpenProject(proj, "Terminal")}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/70 border border-white/[0.08] text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Terminal className="w-3 h-3" />
                  <span>终端</span>
                </button>

                <button
                  onClick={() => onOpenProject(proj, "Finder")}
                  className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/50 hover:text-white active:scale-90 transition-all ml-auto"
                  title="在访达中显示"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* AI Prompts Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {prompts.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-2xl p-5 flex flex-col justify-between space-y-3 group"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <h3 className="text-xs font-semibold text-white/90 truncate">
                      {p.title}
                    </h3>
                  </div>

                  <button
                    onClick={() => onDeletePrompt(p.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-white/30 hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-md transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-black/40 border border-white/[0.05] mt-2.5 text-xs text-white/70 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed">
                  {p.prompt}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.04]">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-white/50">
                  {p.category || "开发"}
                </span>

                <button
                  onClick={() => handleCopyPrompt(p.id, p.prompt)}
                  className="px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-95 text-xs font-medium text-white/80 transition-all flex items-center gap-1.5"
                >
                  {copiedPromptId === p.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 text-xs">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>复制提示词</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Project Modal */}
      {isAddProjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddProjectOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-white/15 shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-white/95 mb-4">
              添加本地工程项目
            </h3>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  项目名称
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：Workbench"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  本地绝对路径
                </label>
                <input
                  type="text"
                  required
                  placeholder="/Users/用户名/项目路径……"
                  value={projPath}
                  onChange={(e) => setProjPath(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5">
                    技术类型 / 类别
                  </label>
                  <input
                    type="text"
                    placeholder="例如：Next.js、Python、Rust"
                    value={projCategory}
                    onChange={(e) => setProjCategory(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5">
                    首选 IDE
                  </label>
                  <select
                    value={projIde}
                    onChange={(e) => setProjIde(e.target.value)}
                    className="w-full bg-[#121216] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="Cursor">Cursor</option>
                    <option value="VSCode">VS Code</option>
                    <option value="Terminal">终端</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  项目描述（可选）
                </label>
                <textarea
                  rows={2}
                  placeholder="项目概要或核心用途……"
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddProjectOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] active:scale-95 text-xs font-medium text-white/70 transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20"
                >
                  添加工程
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Add Prompt Modal */}
      {isAddPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddPromptOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-white/15 shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-white/95 mb-4">
              新建 AI 提示词模板
            </h3>

            <form onSubmit={handleCreatePrompt} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  模板标题
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：架构设计方案评估"
                  value={promptTitle}
                  onChange={(e) => setPromptTitle(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  分类
                </label>
                <input
                  type="text"
                  placeholder="开发 / 架构 / 文案 / 翻译"
                  value={promptCategory}
                  onChange={(e) => setPromptCategory(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  提示词内容
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="请输入详细的提示词内容……"
                  value={promptContent}
                  onChange={(e) => setPromptContent(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.1] focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white outline-none resize-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddPromptOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] active:scale-95 text-xs font-medium text-white/70 transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20"
                >
                  保存模板
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
