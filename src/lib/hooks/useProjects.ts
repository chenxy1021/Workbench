"use client";

import { useCallback, useEffect, useState } from "react";
import { NewProjectInput, Project, ProjectGitStatus, ProjectProgress } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useProjects(initial: Project[], showToast: ShowToast) {
  const [projects, setProjects] = useState<Project[]>(initial);
  const [projectGit, setProjectGit] = useState<ProjectGitStatus[]>([]);
  const [projectGitError, setProjectGitError] = useState<string | null>(null);
  const [projectProgress, setProjectProgress] = useState<ProjectProgress[]>([]);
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
      const statuses = await getDataAdapter().projects.git();
      setProjectGit(statuses);
      setProjectGitError(null);
    } catch (error) {
      // 单独兜底：git 探测失败不能影响书签 / 任务 / 笔记等主数据
      setProjectGitError(errorMessage(error, "Git 状态读取失败"));
    }

    try {
      setProjectProgress(await getDataAdapter().projects.progress());
    } catch {
      // 最近进展属于锦上添花，失败时静默降级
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
        const statuses = await getDataAdapter().projects.git(id);
        const fresh = statuses[0];
        if (fresh) {
          setProjectGit((prev) => [
            ...prev.filter((item) => item.projectId !== fresh.projectId),
            fresh,
          ]);
        } else {
          showToast("刷新 Git 状态失败", "error");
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
      setProjects(await getDataAdapter().projects.list());
    } catch (error) {
      showToast(errorMessage(error, "加载项目失败"), "error");
    }
    await loadProjectGit();
  }, [loadProjectGit, showToast]);

  const openProject = useCallback(
    async (proj: Project, app?: string) => {
      const chosenApp = app || proj.ide || "Cursor";
      try {
        await getDataAdapter().system.open(proj.path, chosenApp);
        showToast(`已使用 ${chosenApp} 打开 ${proj.name} 🚀`);
        await getDataAdapter().projects.touch(proj.id);
      } catch (error) {
        showToast(errorMessage(error, "启动失败"), "error");
      }
    },
    [showToast]
  );

  const updateProject = useCallback(
    async (data: Partial<Project> & { id: number }) => {
      try {
        const updated = await getDataAdapter().projects.update(data);
        setProjects((prev) => prev.map((project) => (project.id === data.id ? updated : project)));
        showToast("项目已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新项目失败"), "error");
      }
    },
    [showToast]
  );

  const addProject = useCallback(
    async (data: NewProjectInput) => {
      try {
        const created = await getDataAdapter().projects.create(data);
        setProjects((prev) => [created, ...prev]);
        showToast("已录入工程项目 💻");
        await refreshProjectGit(created.id);
      } catch (error) {
        showToast(errorMessage(error, "添加失败"), "error");
      }
    },
    [refreshProjectGit, showToast]
  );

  const deleteProject = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().projects.remove(id);
        setProjects((prev) => prev.filter((p) => p.id !== id));
        setProjectGit((prev) => prev.filter((item) => item.projectId !== id));
        showToast("项目已移除");
      } catch (error) {
        showToast(errorMessage(error, "删除失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Project[]) => setProjects(next), []);

  return {
    projects,
    projectGit,
    projectGitError,
    projectProgress,
    gitRefreshingIds,
    reload,
    replace,
    refreshProjectGit,
    openProject,
    addProject,
    updateProject,
    deleteProject,
  };
}
