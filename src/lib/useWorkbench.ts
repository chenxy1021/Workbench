"use client";

import { useCallback, useState } from "react";
import { WorkbenchInitialData } from "@/types/workbench";
import { useToast } from "./hooks/useToast";
import { useBookmarks } from "./hooks/useBookmarks";
import { useTasks } from "./hooks/useTasks";
import { useNotes } from "./hooks/useNotes";
import { usePrompts } from "./hooks/usePrompts";
import { useProjects } from "./hooks/useProjects";

/**
 * 工作台的组合 Hook。
 * 系统指标轮询已经拆到 useSystemStats（由顶栏 / 仪表盘各自订阅），
 * 业务实体也按领域拆成独立 hooks；这里只负责拼装与「全部刷新」。
 */
export function useWorkbench(initialData: WorkbenchInitialData) {
  const { toasts, showToast } = useToast();
  const bookmarksApi = useBookmarks(initialData.bookmarks, showToast);
  const tasksApi = useTasks(initialData.tasks, showToast);
  const notesApi = useNotes(initialData.notes, showToast);
  const projectsApi = useProjects(initialData.projects, showToast);
  const promptsApi = usePrompts(initialData.prompts, showToast);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { reload: reloadBookmarks } = bookmarksApi;
  const { reload: reloadTasks } = tasksApi;
  const { reload: reloadNotes } = notesApi;
  const { reload: reloadProjects } = projectsApi;
  const { reload: reloadPrompts } = promptsApi;

  const fetchAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        reloadBookmarks(),
        reloadTasks(),
        reloadNotes(),
        reloadProjects(),
        reloadPrompts(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [reloadBookmarks, reloadTasks, reloadNotes, reloadProjects, reloadPrompts]);

  return {
    ...bookmarksApi,
    ...tasksApi,
    ...notesApi,
    ...projectsApi,
    ...promptsApi,
    toasts,
    isRefreshing,
    fetchAll,
  };
}
