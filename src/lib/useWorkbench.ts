"use client";

import { useCallback, useState } from "react";
import {
  ApiResponse,
  Project,
  ProjectContextPayload,
  WorkbenchInitialData,
} from "@/types/workbench";
import { errorMessage } from "./hooks/types";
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
  const { prompts } = promptsApi;

  const copyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast("已复制到剪贴板");
      } catch {
        showToast("复制失败，请手动选择文本", "error");
      }
    },
    [showToast]
  );

  /**
   * 打包工程上下文：抓取 git 分支 / 最近提交 / 顶层目录 / diff，
   * 若提示词库里存在 {{context}} 模板则自动套入，最后复制到剪贴板。
   */
  const packProjectContext = useCallback(
    async (project: Project) => {
      try {
        const res = await fetch(`/api/projects/context?id=${project.id}`);
        const json: ApiResponse<ProjectContextPayload> = await res.json();
        if (!json.success || !json.data) {
          showToast(json.error || "打包工程上下文失败", "error");
          return;
        }
        const template = prompts.find((prompt) => prompt.prompt.includes("{{context}}"));
        const text = template
          ? template.prompt.replaceAll("{{context}}", json.data.text)
          : json.data.text;
        await copyText(text);
        showToast(
          template ? `已套用「${template.title}」并复制工程上下文` : "工程上下文已复制"
        );
      } catch (error) {
        showToast(errorMessage(error, "打包工程上下文失败"), "error");
      }
    },
    [copyText, prompts, showToast]
  );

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
    showToast,
    copyText,
    packProjectContext,
  };
}
