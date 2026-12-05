"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiResponse,
  NewProjectInput,
  Project,
  ProjectGitStatus,
} from "@/types/workbench";
import { errorMessage, ShowToast } from "./types";

export function useProjects(initial: Project[], showToast: ShowToast) {
  const [projects, setProjects] = useState<Project[]>(initial);
  const [projectGit, setProjectGit] = useState<ProjectGitStatus[]>([]);
  const [projectGitError, setProjectGitError] = useState<string | null>(null);
  const [gitRefreshingIds, setGitRefreshingIds] = useState<ReadonlySet<number>>(
    () => new Set()
  );

  const markGitRefreshing = useCallback((id: number, busy: boolean) => {
    setGitRefreshingIds((prev) => {
      if (prev.has(id) === busy) return prev;
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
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
      setProjectGitError(errorMessage(error, "Git 状态读取失败"));
    }
  }, []);

  // Git 探测最慢，放到客户端挂载后的下一轮事件循环再跑，不阻塞首屏
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProjectGit();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProjectGit]);

  const refreshProjectGit = useCallback(
    async (id: number) => {
      markGitRefreshing(id, true);
      try {
        const res = await fetch(`/api/projects/git?id=${id}`);
        const json: ApiResponse<ProjectGitStatus[]> = await res.json();
        if (json.success && json.data && json.data[0]) {
          const fresh = json.data[0];
          setProjectGit((prev) => [
            ...prev.filter((item) => item.projectId !== fresh.projectId),
            fresh,
          ]);
        } else {
          showToast(json.error || "刷新 Git 状态失败", "error");
        }
      } catch (error) {
        showToast(errorMessage(error, "刷新 Git 状态失败"), "error");
      } finally {
        markGitRefreshing(id, false);
      }
    },
    [markGitRefreshing, showToast]
  );

  const reload = useCallback(async () => {
    try {
      const [projRes] = await Promise.all([fetch("/api/projects")]);
      const projJson: ApiResponse<Project[]> = await projRes.json();
      if (projJson.success) setProjects(projJson.data ?? []);
    } catch (error) {
      showToast(errorMessage(error, "加载项目失败"), "error");
    }
    await loadProjectGit();
  }, [loadProjectGit, showToast]);

  const openProject = useCallback(
    async (proj: Project, app?: string) => {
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
        showToast(errorMessage(error, "启动失败"), "error");
      }
    },
    [showToast]
  );

  const addProject = useCallback(
    async (data: NewProjectInput) => {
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
        } else {
          showToast(json.error || "添加失败", "error");
        }
      } catch (error) {
        showToast(errorMessage(error, "添加失败"), "error");
      }
    },
    [refreshProjectGit, showToast]
  );

  const deleteProject = useCallback(
    async (id: number) => {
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
    },
    [showToast]
  );

  return {
    projects,
    projectGit,
    projectGitError,
    gitRefreshingIds,
    reload,
    refreshProjectGit,
    openProject,
    addProject,
    deleteProject,
  };
}
