"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Bookmark,
  Task,
  Note,
  Project,
  AIPrompt,
  SystemStats,
  ApiResponse,
  ProjectGitStatus,
  NewTaskInput,
  NewNoteInput,
  NewProjectInput,
  NewPromptInput,
} from "@/types/workbench";
import { ToastMessage } from "@/components/Toast";

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export function useWorkbench() {
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [projectGit, setProjectGit] = useState<ProjectGitStatus[]>([]);
  const [projectGitError, setProjectGitError] = useState<string | null>(null);
  const [gitRefreshingIds, setGitRefreshingIds] = useState<ReadonlySet<number>>(
    () => new Set()
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, type: "success" | "error" | "info" = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/system/stats");
      const json: ApiResponse<SystemStats> = await res.json();
      if (json.success && json.data) setSystemStats(json.data);
    } catch {
      // transient silent retry
    }
  }, []);

  const loadProjectGit = useCallback(async () => {
    try {
      const res = await fetch("/api/projects/git");
      if (!res.ok) throw new Error(`Git 状态接口返回 ${res.status}`);
      const json: ApiResponse<ProjectGitStatus[]> = await res.json();
      if (!json.success) {
        setProjectGitError(json.error || "Git 状态读取失败");
        return;
      }
      setProjectGit(json.data ?? []);
      setProjectGitError(null);
    } catch (error) {
      // 单独兜底：git 探测失败不能影响书签 / 任务 / 笔记等主数据
      setProjectGitError(messageOf(error, "Git 状态读取失败"));
    }
  }, []);

  const loadAll = useCallback(async () => {
    const mainData = (async () => {
      try {
        const [bmRes, taskRes, noteRes, projRes, promptRes] = await Promise.all([
          fetch("/api/bookmarks"),
          fetch("/api/tasks"),
          fetch("/api/notes"),
          fetch("/api/projects"),
          fetch("/api/prompts"),
        ]);
        const [bmJson, taskJson, noteJson, projJson, promptJson] = (await Promise.all([
          bmRes.json(),
          taskRes.json(),
          noteRes.json(),
          projRes.json(),
          promptRes.json(),
        ])) as [
          ApiResponse<Bookmark[]>,
          ApiResponse<Task[]>,
          ApiResponse<Note[]>,
          ApiResponse<Project[]>,
          ApiResponse<AIPrompt[]>,
        ];

        if (bmJson.success) setBookmarks(bmJson.data ?? []);
        if (taskJson.success) setTasks(taskJson.data ?? []);
        if (noteJson.success) setNotes(noteJson.data ?? []);
        if (projJson.success) setProjects(projJson.data ?? []);
        if (promptJson.success) setPrompts(promptJson.data ?? []);
        await fetchStats();
      } catch (error) {
        showToast(messageOf(error, "加载工作台数据失败"), "error");
      }
    })();

    // Git 探测单独发送：最慢的 git status 不再挡住首屏渲染
    const gitData = loadProjectGit();

    await Promise.all([mainData, gitData]);
  }, [fetchStats, loadProjectGit, showToast]);

  const fetchAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadAll();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadAll]);

  useEffect(() => {
    // 初次加载放到下一轮事件循环，避免 effect 同步 setState 触发级联渲染
    const initialLoad = setTimeout(() => {
      void loadAll();
    }, 0);
    const statsTimer = setInterval(fetchStats, 6000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(statsTimer);
    };
  }, [loadAll, fetchStats]);

  const markGitRefreshing = useCallback((id: number, busy: boolean) => {
    setGitRefreshingIds((prev) => {
      if (prev.has(id) === busy) return prev;
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const refreshProjectGit = useCallback(async (id: number) => {
    markGitRefreshing(id, true);
    try {
      const res = await fetch(`/api/projects/git?id=${id}`);
      const json: ApiResponse<ProjectGitStatus[]> = await res.json();
      if (json.success && json.data && json.data[0]) {
        const fresh = json.data[0];
        setProjectGit((prev) => [...prev.filter((item) => item.projectId !== fresh.projectId), fresh]);
      } else {
        showToast(json.error || "刷新 Git 状态失败", "error");
      }
    } catch (error) {
      showToast(messageOf(error, "刷新 Git 状态失败"), "error");
    } finally {
      markGitRefreshing(id, false);
    }
  }, [markGitRefreshing, showToast]);

  // Bookmark Operations
  const openBookmark = useCallback(async (bm: Bookmark) => {
    window.open(bm.url, "_blank");
    try {
      await fetch("/api/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bm.id, action: "click" }),
      });
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bm.id ? { ...b, clicks: b.clicks + 1 } : b))
      );
    } catch {}
  }, []);

  const addBookmark = useCallback(async (data: { title: string; url: string; category: string }) => {
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Bookmark> = await res.json();
      if (json.success && json.data) {
        setBookmarks((prev) => [json.data!, ...prev]);
        showToast("已成功添加书签 🌟");
      }
    } catch {
      showToast("添加书签失败", "error");
    }
  }, [showToast]);

  const deleteBookmark = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/bookmarks?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setBookmarks((prev) => prev.filter((b) => b.id !== id));
        showToast("书签已移除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  // Task Operations
  const addTask = useCallback(async (data: NewTaskInput) => {
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Task> = await res.json();
      if (json.success && json.data) {
        setTasks((prev) => [json.data!, ...prev]);
        showToast("新建任务成功 🎯");
      }
    } catch {
      showToast("创建任务失败", "error");
    }
  }, [showToast]);

  const updateTask = useCallback(async (data: Partial<Task> & { id: number }) => {
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Task> = await res.json();
      if (json.success && json.data) {
        setTasks((prev) => prev.map((t) => (t.id === data.id ? json.data! : t)));
        showToast("任务状态已更新");
      }
    } catch {
      showToast("更新任务失败", "error");
    }
  }, [showToast]);

  const deleteTask = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setTasks((prev) => prev.filter((t) => t.id !== id));
        showToast("任务已删除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  // Note Operations
  const addNote = useCallback(async (data: NewNoteInput) => {
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Note> = await res.json();
      if (json.success && json.data) {
        setNotes((prev) => [json.data!, ...prev]);
        showToast("笔记已保存 📝");
      }
    } catch {
      showToast("保存笔记失败", "error");
    }
  }, [showToast]);

  const updateNote = useCallback(async (data: Partial<Note> & { id: number }) => {
    try {
      const res = await fetch("/api/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Note> = await res.json();
      if (json.success && json.data) {
        setNotes((prev) => prev.map((n) => (n.id === data.id ? json.data! : n)));
        showToast("笔记已更新");
      }
    } catch {
      showToast("更新笔记失败", "error");
    }
  }, [showToast]);

  const deleteNote = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setNotes((prev) => prev.filter((n) => n.id !== id));
        showToast("笔记已删除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  // Project Operations
  const openProject = useCallback(async (proj: Project, app?: string) => {
    const chosenApp = app || proj.ide || "Cursor";
    try {
      const res = await fetch("/api/system/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPath: proj.path, app: chosenApp }),
      });
      const json: ApiResponse = await res.json();
      if (json.success) {
        showToast(`已使用 ${chosenApp} 打开 ${proj.name} 🚀`);
        await fetch("/api/projects", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: proj.id }),
        });
      } else {
        showToast(json.error || "启动失败", "error");
      }
    } catch (error) {
      showToast(messageOf(error, "启动失败"), "error");
    }
  }, [showToast]);

  const addProject = useCallback(async (data: NewProjectInput) => {
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<Project> = await res.json();
      if (json.success && json.data) {
        setProjects((prev) => [json.data!, ...prev]);
        showToast("已录入工程项目 💻");
        await refreshProjectGit(json.data.id);
      }
    } catch {
      showToast("添加失败", "error");
    }
  }, [showToast, refreshProjectGit]);

  const deleteProject = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/projects?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        setProjectGit((prev) => prev.filter((item) => item.projectId !== id));
        showToast("项目已移除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  // Prompt Operations
  const addPrompt = useCallback(async (data: NewPromptInput) => {
    try {
      const res = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json: ApiResponse<AIPrompt> = await res.json();
      if (json.success && json.data) {
        setPrompts((prev) => [json.data!, ...prev]);
        showToast("已保存 Prompt 模板 🤖");
      }
    } catch {
      showToast("保存失败", "error");
    }
  }, [showToast]);

  const deletePrompt = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/prompts?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setPrompts((prev) => prev.filter((p) => p.id !== id));
        showToast("Prompt 模板已删除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  return {
    systemStats,
    bookmarks,
    tasks,
    notes,
    projects,
    prompts,
    projectGit,
    projectGitError,
    gitRefreshingIds,
    isRefreshing,
    toasts,
    fetchAll,
    refreshProjectGit,
    openBookmark,
    addBookmark,
    deleteBookmark,
    addTask,
    updateTask,
    deleteTask,
    addNote,
    updateNote,
    deleteNote,
    openProject,
    addProject,
    deleteProject,
    addPrompt,
    deletePrompt,
  };
}
