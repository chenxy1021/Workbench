"use client";

import { useState, useEffect, useCallback } from "react";
import { Bookmark, Task, Note, Project, AIPrompt, SystemStats, ApiResponse } from "@/types/workbench";
import { ToastMessage } from "@/components/Toast";

export function useWorkbench() {
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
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

  const fetchAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [bmRes, taskRes, noteRes, projRes, promptRes] = await Promise.all([
        fetch("/api/bookmarks"),
        fetch("/api/tasks"),
        fetch("/api/notes"),
        fetch("/api/projects"),
        fetch("/api/prompts"),
      ]);
      const [bmJson, taskJson, noteJson, projJson, promptJson] = await Promise.all([
        bmRes.json(),
        taskRes.json(),
        noteRes.json(),
        projRes.json(),
        promptRes.json(),
      ]);

      if (bmJson.success) setBookmarks(bmJson.data);
      if (taskJson.success) setTasks(taskJson.data);
      if (noteJson.success) setNotes(noteJson.data);
      if (projJson.success) setProjects(projJson.data);
      if (promptJson.success) setPrompts(promptJson.data);
      await fetchStats();
    } catch (e: any) {
      showToast(e.message, "error");
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchStats, showToast]);

  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchStats, 6000);
    return () => clearInterval(timer);
  }, [fetchAll, fetchStats]);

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
  const addTask = useCallback(async (data: any) => {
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
  const addNote = useCallback(async (data: any) => {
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
    } catch (e: any) {
      showToast(e.message, "error");
    }
  }, [showToast]);

  const addProject = useCallback(async (data: any) => {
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
      }
    } catch {
      showToast("添加失败", "error");
    }
  }, [showToast]);

  const deleteProject = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/projects?id=${id}`, { method: "DELETE" });
      const json: ApiResponse = await res.json();
      if (json.success) {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        showToast("项目已移除");
      }
    } catch {
      showToast("删除失败", "error");
    }
  }, [showToast]);

  // Prompt Operations
  const addPrompt = useCallback(async (data: any) => {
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
    isRefreshing,
    toasts,
    fetchAll,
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
