"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  FolderGit2,
  Sparkles,
  Plus,
  Play,
  Terminal,
  Copy,
  Check,
  CheckCircle2,
  CircleDot,
  GitBranch,
  RotateCw,
  Trash2,
  FolderOpen,
  Code,
  PanelRight,
  PackageOpen,
  Download,
  Upload,
  Database,
  Settings2,
  Loader2,
  Rss,
  CloudUpload,
} from "lucide-react";
import {
  Project,
  AIPrompt,
  ProjectGitStatus,
  GitRepoStatus,
  NewProjectInput,
  NewPromptInput,
  DetailItem,
  ImportPayload,
} from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { usePorts } from "@/lib/hooks/usePorts";
import { useProjectScripts } from "@/lib/hooks/useProjectScripts";
import { useFeeds } from "@/lib/hooks/useFeeds";
import {
  AIConfigView,
  FeedSourceType,
  ProjectProgress,
  ProjectStatus,
  Task,
} from "@/types/workbench";

type NotifyType = "success" | "error" | "info";

interface WorkspaceViewProps {
  projects: Project[];
  tasks?: Task[];
  prompts: AIPrompt[];
  projectGit: ProjectGitStatus[];
  projectGitError: string | null;
  projectProgress?: ProjectProgress[];
  gitRefreshingIds: ReadonlySet<number>;
  onOpenProject: (proj: Project, app?: string) => void;
  onAddProject: (data: NewProjectInput) => void;
  onUpdateProject?: (data: Partial<Project> & { id: number }) => void | Promise<void>;
  onDeleteProject: (id: number) => void;
  onAddPrompt: (data: NewPromptInput) => void;
  onDeletePrompt: (id: number) => void;
  onRefreshGit: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
  onPackContext?: (project: Project) => void;
  onRefreshAll?: () => void | Promise<void>;
  onNotify?: (text: string, type?: NotifyType) => void;
}

function ProjectGitRow({
  status,
  error,
  loading,
  onRefresh,
}: {
  status?: GitRepoStatus;
  error: string | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  let body: React.ReactNode;

  if (!status) {
    body = error ? (
      <span className="text-red-400/80" title={error}>
        Git 状态读取失败
      </span>
    ) : (
      <span className="text-fg-subtle">正在检测 Git 状态…</span>
    );
  } else if (!status.isRepo) {
    const label =
      status.reason === "not-repo"
        ? "非 Git 仓库"
        : status.reason === "missing"
          ? "路径未找到"
          : status.reason === "not-directory"
            ? "不是文件夹"
            : status.reason === "timeout"
              ? "Git 状态读取超时"
              : status.error || "Git 状态不可用";
    body = <span className="text-fg-subtle">{label}</span>;
  } else {
    const branchLabel = status.detached
      ? `分离 HEAD${status.head ? ` · ${status.head}` : ""}`
      : status.branch || "未知分支";

    body = (
      <>
        <span className="inline-flex items-center gap-1 text-cyan-300/90">
          <GitBranch className="w-3 h-3" />
          <span className="font-mono truncate max-w-[10rem]">{branchLabel}</span>
        </span>
        {typeof status.dirtyCount === "number" ? (
          status.dirtyCount === 0 ? (
            <span className="inline-flex items-center gap-1 text-emerald-400/90">
              <CheckCircle2 className="w-3 h-3" />
              工作区干净
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-300/90">
              <CircleDot className="w-3 h-3" />
              {status.dirtyCount} 处未提交
            </span>
          )
        ) : (
          <span className="text-red-400/80">{status.error || "状态读取失败"}</span>
        )}
        {((status.ahead ?? 0) > 0 || (status.behind ?? 0) > 0) && (
          <span className="font-mono text-fg-subtle">
            {(status.ahead ?? 0) > 0 ? `↑${status.ahead}` : ""}
            {(status.behind ?? 0) > 0 ? ` ↓${status.behind}` : ""}
          </span>
        )}
      </>
    );
  }

  return (
    <div className="mt-2 flex min-h-[18px] items-center gap-2.5 text-[11px]">
      {body}
      <button
        onClick={onRefresh}
        title="刷新 Git 状态"
        className="ml-auto p-1 rounded-lg text-fg-subtle hover:text-fg hover:bg-surface-2 active:scale-90 transition-all"
      >
        <RotateCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
      </button>
    </div>
  );
}

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "在做",
  wrapping: "收尾",
  stalled: "停滞",
  paused: "搁置",
  archived: "归档",
};

function ProjectMeta({
  project,
  tasks,
  progress,
  onUpdate,
}: {
  project: Project;
  tasks: Task[];
  progress?: ProjectProgress;
  onUpdate?: (data: Partial<Project> & { id: number }) => void | Promise<void>;
}) {
  const projectTasks = tasks.filter((task) => task.project_id === project.id);
  const doneCount = projectTasks.filter((task) => task.status === "done").length;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2">
        <select
          value={project.status}
          onChange={(event) =>
            void onUpdate?.({ id: project.id, status: event.target.value as ProjectStatus })
          }
          className={`text-[10px] px-2 py-0.5 rounded-full border outline-none bg-surface-2 ${
            project.status === "active"
              ? "text-emerald-300 border-emerald-500/30"
              : project.status === "wrapping"
                ? "text-blue-300 border-blue-500/30"
                : project.status === "stalled"
                  ? "text-amber-300 border-amber-500/30"
                  : "text-fg-subtle border-line-subtle"
          }`}
        >
          {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((status) => (
            <option key={status} value={status}>
              {PROJECT_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <span className="text-[10px] text-fg-subtle">
          任务 {doneCount}/{projectTasks.length} 完成
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] text-fg-subtle shrink-0">下一步</span>
        <input
          key={`${project.id}:${project.next_step}`}
          defaultValue={project.next_step}
          placeholder="一句可执行的下一步，回车保存"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          onBlur={(event) => {
            const value = event.target.value.trim();
            if (value !== project.next_step) {
              void onUpdate?.({ id: project.id, next_step: value });
            }
          }}
          className={`flex-1 min-w-0 bg-transparent border-b py-1 text-[11px] outline-none ${
            project.next_step
              ? "border-line-subtle focus:border-blue-500 text-fg"
              : "border-amber-500/40 focus:border-amber-400 text-amber-200 placeholder:text-amber-300/50"
          }`}
        />
      </div>

      {progress && (
        <div className="flex items-center gap-1.5 text-[10px] text-fg-subtle">
          <span className="shrink-0 text-fg-subtle">最近进展</span>
          <span className="truncate text-fg-muted">{progress.summary || "暂无记录"}</span>
          {progress.at && (
            <span className="ml-auto font-mono shrink-0">
              {new Date(progress.at).toLocaleDateString("zh-CN")}
            </span>
          )}
          {typeof progress.dirtyCount === "number" && progress.dirtyCount > 0 && (
            <span className="text-amber-300 shrink-0">{progress.dirtyCount} 处未提交</span>
          )}
        </div>
      )}
    </div>
  );
}

export function WorkspaceView({
  projects,
  tasks = [],
  prompts,
  projectGit,
  projectGitError,
  projectProgress = [],
  gitRefreshingIds,
  onOpenProject,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onAddPrompt,
  onDeletePrompt,
  onRefreshGit,
  onOpenDetail,
  onPackContext,
  onRefreshAll,
  onNotify,
}: WorkspaceViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<"projects" | "prompts" | "data" | "settings">(
    "projects"
  );
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const [isAddPromptOpen, setIsAddPromptOpen] = useState(false);
  const [copiedPromptId, setCopiedPromptId] = useState<number | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notify = (text: string, type: NotifyType = "success") => onNotify?.(text, type);
  const { ports } = usePorts();
  const { byProject: scriptsByProject } = useProjectScripts();
  const [runningScript, setRunningScript] = useState<string | null>(null);
  const [commitBusyId, setCommitBusyId] = useState<number | null>(null);

  const [aiConfig, setAiConfig] = useState<AIConfigView | null>(null);
  const [aiProvider, setAiProvider] = useState<AIConfigView["provider"]>("openai");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiSaving, setAiSaving] = useState(false);

  const feedsApi = useFeeds();
  const [feedType, setFeedType] = useState<FeedSourceType>("rss");
  const [feedLabel, setFeedLabel] = useState("");
  const [feedUrl, setFeedUrl] = useState("");
  const [feedSaving, setFeedSaving] = useState(false);

  const [backupRepo, setBackupRepo] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupResult, setBackupResult] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [config, settings] = await Promise.all([
          getDataAdapter().ai.config(),
          getDataAdapter().settings.getAll(),
        ]);
        if (cancelled) return;
        setAiConfig(config);
        setAiProvider(config.provider);
        setAiBaseUrl(config.baseUrl);
        setAiModel(config.model);
        setBackupRepo(settings["backup-repo"] ?? "");
      } catch {
        // 配置接口不可用时保持空表单
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const saveAiConfig = async () => {
    setAiSaving(true);
    try {
      const saved = await getDataAdapter().ai.saveConfig({
        provider: aiProvider,
        baseUrl: aiBaseUrl,
        model: aiModel,
        ...(aiApiKey ? { apiKey: aiApiKey } : {}),
      });
      setAiConfig(saved);
      setAiApiKey("");
      notify("AI 配置已保存");
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "保存 AI 配置失败", "error");
    } finally {
      setAiSaving(false);
    }
  };

  const addFeedSource = async () => {
    if (!feedLabel.trim() || !feedUrl.trim()) {
      notify("请填写订阅名称和地址", "error");
      return;
    }
    setFeedSaving(true);
    try {
      const current = feedsApi.snapshot?.sources ?? [];
      const next = [
        ...current,
        {
          id: `${feedType}:${feedUrl.trim()}`,
          type: feedType,
          label: feedLabel.trim(),
          url: feedUrl.trim(),
        },
      ];
      await feedsApi.save(next);
      setFeedLabel("");
      setFeedUrl("");
      notify("订阅源已添加");
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "添加订阅失败", "error");
    } finally {
      setFeedSaving(false);
    }
  };

  const removeFeedSource = async (id: string) => {
    const current = feedsApi.snapshot?.sources ?? [];
    try {
      await feedsApi.save(current.filter((source) => source.id !== id));
      notify("订阅源已移除");
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "移除订阅失败", "error");
    }
  };

  const syncBackup = async () => {
    if (!backupRepo.trim()) {
      notify("请先填写本地 Git 备份仓库路径", "error");
      return;
    }
    setBackupBusy(true);
    setBackupResult(null);
    try {
      await getDataAdapter().settings.set("backup-repo", backupRepo.trim());
      const result = await getDataAdapter().data.syncBackup(backupRepo.trim());
      setBackupResult(
        result.changed
          ? `已提交 ${result.commit ?? ""}${result.pushed ? " 并推送" : "（仓库未配置远端）"}`
          : "数据无变化，无需提交"
      );
      notify("Git 备份同步完成");
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "备份同步失败";
      setBackupResult(message);
      notify(message, "error");
    } finally {
      setBackupBusy(false);
    }
  };

  const generateCommitMessage = async (proj: Project) => {
    setCommitBusyId(proj.id);
    try {
      const text = await getDataAdapter().ai.commitMessage(proj.id);
      await navigator.clipboard.writeText(text);
      notify(`已生成并复制「${proj.name}」的 Commit Message`);
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "生成 Commit Message 失败", "error");
    } finally {
      setCommitBusyId(null);
    }
  };

  const startScript = async (proj: Project, script: string) => {
    const key = `${proj.id}:${script}`;
    setRunningScript(key);
    try {
      await getDataAdapter().projects.runScript(proj.id, script);
      notify(`已在终端启动 ${script}`);
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "启动脚本失败", "error");
    } finally {
      setRunningScript(null);
    }
  };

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

  const exportJson = async () => {
    try {
      // 保存动作下沉到 DataAdapter：Web 走 Blob 下载，Tauri 弹原生保存框；
      // 返回 false 说明用户在原生保存框中取消，不提示“已导出”
      const saved = await getDataAdapter().data.saveExport("json");
      if (saved) notify("已导出 JSON 备份");
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "导出失败", "error");
    }
  };

  const exportMarkdown = async () => {
    try {
      const saved = await getDataAdapter().data.saveExport("markdown");
      if (saved) notify("已导出 Markdown 文档");
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "导出失败", "error");
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    let payload: ImportPayload;
    try {
      const parsed = JSON.parse(await file.text()) as { data?: ImportPayload };
      payload = parsed.data ?? (parsed as ImportPayload);
    } catch {
      notify("导入失败：文件不是有效的 JSON", "error");
      return;
    }

    try {
      const counts = await getDataAdapter().data.importData(importMode, payload);
      notify(
        `导入完成：书签 ${counts.bookmarks} · 任务 ${counts.tasks} · 笔记 ${counts.notes} · 工程 ${counts.projects} · 提示词 ${counts.prompts}`
      );
      await onRefreshAll?.();
    } catch (error) {
      notify(error instanceof Error && error.message ? error.message : "导入失败", "error");
    }
  };

  const chooseImport = (mode: "merge" | "replace") => {
    setImportMode(mode);
    // 等 React 把 mode 写进 state 后再触发文件选择
    requestAnimationFrame(() => fileInputRef.current?.click());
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
            <h2 className="text-base font-semibold text-fg-strong">项目与 AI 工作区</h2>
            <p className="text-xs text-fg-muted">本地开发工作空间一键唤起与精选提示词库</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeSubTab === "projects" && (
            <button
              onClick={() => setIsAddProjectOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>添加工程</span>
            </button>
          )}
          {activeSubTab === "prompts" && (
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
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <FolderGit2 className="w-4 h-4 text-cyan-400" />
          <span>本地开发项目 ({projects.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab("prompts")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            activeSubTab === "prompts"
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>AI 提示词模板库 ({prompts.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab("data")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            activeSubTab === "data"
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <Database className="w-4 h-4 text-emerald-400" />
          <span>数据备份与导入</span>
        </button>

        <button
          onClick={() => setActiveSubTab("settings")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            activeSubTab === "settings"
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg"
          }`}
        >
          <Settings2 className="w-4 h-4 text-fg-muted" />
          <span>设置与同步</span>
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
                    <h3 className="text-sm font-semibold text-fg-strong">
                      {proj.name}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted">
                      {proj.category || "通用"}
                    </span>
                    {ports
                      .filter((port) => port.projectId === proj.id)
                      .slice(0, 1)
                      .map((port) => (
                        <span
                          key={port.port}
                          title={`${port.process} · PID ${port.pid}`}
                          className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          运行中 :{port.port}
                        </span>
                      ))}
                  </div>

                  <button
                    onClick={() => onDeleteProject(proj.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-lg transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {proj.description && (
                  <p className="text-xs text-fg-muted mt-1.5 line-clamp-2">
                    {proj.description}
                  </p>
                )}

                <div className="p-2.5 rounded-xl bg-code border border-line-subtle mt-3 font-mono text-[11px] text-fg-muted truncate flex items-center justify-between">
                  <span className="truncate">{proj.path}</span>
                  {proj.exists === false && (
                    <span className="text-[10px] text-red-400 shrink-0 ml-2">路径未找到</span>
                  )}
                </div>

                {proj.exists !== false && (
                  <ProjectGitRow
                    status={projectGit.find((item) => item.projectId === proj.id)?.status}
                    error={projectGitError}
                    loading={gitRefreshingIds.has(proj.id)}
                    onRefresh={() => onRefreshGit(proj.id)}
                  />
                )}

                <ProjectMeta
                  project={proj}
                  tasks={tasks}
                  progress={projectProgress.find((item) => item.projectId === proj.id)}
                  onUpdate={onUpdateProject}
                />

                {(scriptsByProject.get(proj.id) ?? []).length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {(scriptsByProject.get(proj.id) ?? []).slice(0, 5).map((script) => {
                      const busy = runningScript === `${proj.id}:${script.name}`;
                      return (
                        <button
                          key={`${script.source}:${script.name}`}
                          onClick={() => void startScript(proj, script.name)}
                          disabled={busy}
                          title={script.command}
                          className="px-2 py-1 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle hover:border-line text-[10px] font-mono text-fg-muted hover:text-fg-strong active:scale-95 transition-all inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          <Play className={`w-2.5 h-2.5 ${busy ? "animate-pulse" : ""}`} />
                          {script.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onOpenProject(proj, "Cursor")}
                  className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-500/30 text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Cursor 打开</span>
                </button>

                <button
                  onClick={() => onOpenProject(proj, "VSCode")}
                  className="px-3 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg border border-line-subtle text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Code className="w-3 h-3" />
                  <span>VS Code 打开</span>
                </button>

                <button
                  onClick={() => onOpenProject(proj, "Terminal")}
                  className="px-3 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg border border-line-subtle text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Terminal className="w-3 h-3" />
                  <span>终端</span>
                </button>

                {onPackContext && (
                  <button
                    onClick={() => onPackContext(proj)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
                    title="抓取分支 / 提交 / 目录 / diff，套入提示词并复制"
                  >
                    <PackageOpen className="w-3 h-3" />
                    <span>打包上下文</span>
                  </button>
                )}

                <button
                  onClick={() => void generateCommitMessage(proj)}
                  disabled={commitBusyId === proj.id}
                  title="用已配置的 AI 读取未提交 diff，生成并复制 Commit Message"
                  className="px-3 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-60"
                >
                  {commitBusyId === proj.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>AI Commit</span>
                </button>

                {onOpenDetail && (
                  <button
                    onClick={() => onOpenDetail({ kind: "project", item: proj })}
                    className="p-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong active:scale-90 transition-all"
                    title="查看详情"
                  >
                    <PanelRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => onOpenProject(proj, "Finder")}
                  className="p-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong active:scale-90 transition-all ml-auto"
                  title="在访达中显示"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : activeSubTab === "prompts" ? (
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
                    <h3 className="text-xs font-semibold text-fg-strong truncate">
                      {p.title}
                    </h3>
                  </div>

                  <button
                    onClick={() => onDeletePrompt(p.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-md transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-code border border-line-subtle mt-2.5 text-xs text-fg font-mono whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed">
                  {p.prompt}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted">
                  {p.category || "开发"}
                </span>

                <button
                  onClick={() => handleCopyPrompt(p.id, p.prompt)}
                  className="px-2.5 py-1 rounded-xl bg-surface-1 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all flex items-center gap-1.5"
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
      ) : activeSubTab === "data" ? (
        /* Data backup / import panel */
        <div className="glass-card rounded-3xl p-6 space-y-5 max-w-3xl">
          <div>
            <h3 className="text-sm font-semibold text-fg-strong">数据备份与迁移</h3>
            <p className="text-xs text-fg-muted mt-1 leading-relaxed">
              所有数据保存在本地 SQLite（`data/workbench.sqlite`）。可以导出成 JSON 做完整备份，或导出
              Markdown 便于阅读；导入时选择「合并」追加数据，「覆盖」会先清空现有数据。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={exportJson}
              className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              导出 JSON
            </button>
            <button
              onClick={exportMarkdown}
              className="px-3.5 py-2 rounded-xl bg-surface-1 hover:bg-surface-3 text-fg border border-line-subtle text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              导出 Markdown
            </button>
            <button
              onClick={() => chooseImport("merge")}
              className="px-3.5 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/30 text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              导入 JSON（合并）
            </button>
            <button
              onClick={() => chooseImport("replace")}
              className="px-3.5 py-2 rounded-xl bg-surface-1 hover:bg-red-500/15 text-fg-muted hover:text-red-300 border border-line-subtle text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              导入 JSON（覆盖）
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <div className="rounded-2xl bg-surface-1 border border-line-subtle p-4 text-[11px] text-fg-subtle leading-relaxed">
            提示：覆盖导入会清空当前的书签、任务、笔记、本地工程与提示词，再写入文件内容。导入前建议先导出一份
            JSON 备份。
          </div>
        </div>
      ) : (
        /* AI 配置 / 信息流 / Git 备份同步 */
        <div className="space-y-4 max-w-3xl">
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-semibold text-fg-strong">AI 服务</h3>
              {aiConfig?.hasKey && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  已配置 Key
                </span>
              )}
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              支持 OpenAI 兼容接口与本地 Ollama。密钥只保存在本机 SQLite，不会返回给页面；用于 ⌘K 任务拆解、笔记代码解释与 Commit Message。
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">服务商</label>
                <select
                  value={aiProvider}
                  onChange={(event) => setAiProvider(event.target.value as AIConfigView["provider"])}
                  className="w-full bg-surface-1 border border-line focus:border-violet-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                >
                  <option value="openai">OpenAI 兼容</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="ollama">本地 Ollama</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">模型</label>
                <input
                  type="text"
                  value={aiModel}
                  onChange={(event) => setAiModel(event.target.value)}
                  placeholder="gpt-4o-mini / claude-sonnet-4-5 / llama3.2"
                  className="w-full bg-surface-1 border border-line focus:border-violet-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-fg-muted mb-1.5">Base URL</label>
                <input
                  type="text"
                  value={aiBaseUrl}
                  onChange={(event) => setAiBaseUrl(event.target.value)}
                  placeholder="https://api.openai.com/v1 / http://127.0.0.1:11434/v1"
                  className="w-full bg-surface-1 border border-line focus:border-violet-500 rounded-xl px-3 py-2 text-xs font-mono text-fg-strong outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-fg-muted mb-1.5">API Key</label>
                <input
                  type="password"
                  value={aiApiKey}
                  onChange={(event) => setAiApiKey(event.target.value)}
                  placeholder={aiConfig?.hasKey ? "已保存，留空表示不修改" : "sk-…（Ollama 可留空）"}
                  className="w-full bg-surface-1 border border-line focus:border-violet-500 rounded-xl px-3 py-2 text-xs font-mono text-fg-strong outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => void saveAiConfig()}
                disabled={aiSaving}
                className="px-3.5 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 text-violet-300 border border-violet-500/30 text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {aiSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                保存 AI 配置
              </button>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Rss className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-fg-strong">信息流订阅</h3>
              <span className="text-[10px] text-fg-subtle">
                {feedsApi.snapshot?.items.length ?? 0} 条动态
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr_1.6fr_auto] gap-2">
              <select
                value={feedType}
                onChange={(event) => setFeedType(event.target.value as FeedSourceType)}
                className="bg-surface-1 border border-line rounded-xl px-2 py-2 text-xs text-fg-strong outline-none"
              >
                <option value="rss">RSS</option>
                <option value="github">GitHub</option>
              </select>
              <input
                value={feedLabel}
                onChange={(event) => setFeedLabel(event.target.value)}
                placeholder="名称，如 V2EX"
                className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
              />
              <input
                value={feedUrl}
                onChange={(event) => setFeedUrl(event.target.value)}
                placeholder="RSS 地址 或 https://github.com/owner/repo"
                className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs font-mono text-fg-strong outline-none"
              />
              <button
                onClick={() => void addFeedSource()}
                disabled={feedSaving}
                className="px-3 py-2 rounded-xl bg-surface-1 hover:bg-surface-3 border border-line-subtle text-xs text-fg font-medium active:scale-95 transition-all disabled:opacity-60"
              >
                添加
              </button>
            </div>

            <div className="space-y-2">
              {(feedsApi.snapshot?.sources ?? []).length === 0 ? (
                <p className="text-[11px] text-fg-subtle">
                  还没有订阅源。添加 RSS 或 GitHub 仓库后，仪表盘会出现「技术动态」卡片。
                </p>
              ) : (
                (feedsApi.snapshot?.sources ?? []).map((source) => (
                  <div
                    key={source.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-surface-1 border border-line-subtle"
                  >
                    {source.type === "github" ? (
                      <GitBranch className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                    ) : (
                      <Rss className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="text-xs text-fg-strong shrink-0">{source.label}</span>
                    <span className="text-[10px] text-fg-subtle font-mono truncate flex-1">
                      {source.url}
                    </span>
                    <button
                      onClick={() => void removeFeedSource(source.id)}
                      className="p-1 rounded-md text-fg-subtle hover:text-red-400 hover:bg-red-500/15 transition-all"
                      title="移除订阅"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
              {(feedsApi.snapshot?.errors ?? []).length > 0 && (
                <p className="text-[10px] text-amber-400/80">
                  {feedsApi.snapshot?.errors?.join("；")}
                </p>
              )}
            </div>
          </div>

          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CloudUpload className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-fg-strong">Git 备份同步</h3>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed">
              把当前数据导出为 `workbench-backup.json`，写入指定的本地 Git 仓库，提交并推送到远端。只提交这一个文件，不影响仓库里的其它改动。
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={backupRepo}
                onChange={(event) => setBackupRepo(event.target.value)}
                placeholder="/Users/you/backup-repo"
                className="flex-1 bg-surface-1 border border-line focus:border-emerald-500 rounded-xl px-3 py-2 text-xs font-mono text-fg-strong outline-none"
              />
              <button
                onClick={() => void syncBackup()}
                disabled={backupBusy}
                className="px-3.5 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/30 text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {backupBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                一键同步
              </button>
            </div>
            {backupResult && (
              <p className="text-[11px] text-fg-muted font-mono break-all">{backupResult}</p>
            )}
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      {isAddProjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddProjectOpen(false)}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-line shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-fg-strong mb-4">
              添加本地工程项目
            </h3>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  项目名称
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：Workbench"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  本地绝对路径
                </label>
                <input
                  type="text"
                  required
                  placeholder="/Users/用户名/项目路径……"
                  value={projPath}
                  onChange={(e) => setProjPath(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong font-mono outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    技术类型 / 类别
                  </label>
                  <input
                    type="text"
                    placeholder="例如：Next.js、Python、Rust"
                    value={projCategory}
                    onChange={(e) => setProjCategory(e.target.value)}
                    className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    首选 IDE
                  </label>
                  <select
                    value={projIde}
                    onChange={(e) => setProjIde(e.target.value)}
                    className="w-full bg-surface-solid border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  >
                    <option value="Cursor">Cursor</option>
                    <option value="VSCode">VS Code</option>
                    <option value="Terminal">终端</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  项目描述（可选）
                </label>
                <textarea
                  rows={2}
                  placeholder="项目概要或核心用途……"
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddProjectOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all"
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
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-line shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-fg-strong mb-4">
              新建 AI 提示词模板
            </h3>

            <form onSubmit={handleCreatePrompt} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  模板标题
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：架构设计方案评估"
                  value={promptTitle}
                  onChange={(e) => setPromptTitle(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  分类
                </label>
                <input
                  type="text"
                  placeholder="开发 / 架构 / 文案 / 翻译"
                  value={promptCategory}
                  onChange={(e) => setPromptCategory(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  提示词内容
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="请输入详细的提示词内容……"
                  value={promptContent}
                  onChange={(e) => setPromptContent(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none resize-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddPromptOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all"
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
