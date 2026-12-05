"use client";

import { useCallback, useEffect, useState } from "react";
import { Project, WorkbenchInitialData } from "@/types/workbench";
import { getDataAdapter } from "./data-adapter";
import { errorMessage } from "./hooks/types";
import { useToast } from "./hooks/useToast";
import { useBookmarks } from "./hooks/useBookmarks";
import { useTasks } from "./hooks/useTasks";
import { useNotes } from "./hooks/useNotes";
import { usePrompts } from "./hooks/usePrompts";
import { useProjects } from "./hooks/useProjects";
import { useAutomations } from "./hooks/useAutomations";
import { useGoals } from "./hooks/useGoals";
import { useResearch } from "./hooks/useResearch";
import { useResources } from "./hooks/useResources";
import { setFocusRecordedHandler } from "./hooks/useFocusTimer";

/**
 * 工作台的组合 Hook。
 * 系统指标轮询已经拆到 useSystemStats（由顶栏 / 仪表盘各自订阅），
 * 业务实体也按领域拆成独立 hooks；这里只负责拼装与「全部刷新」。
 */
export function useWorkbench(initialData: WorkbenchInitialData | null) {
  const { toasts, showToast } = useToast();
  const bookmarksApi = useBookmarks(initialData?.bookmarks ?? [], showToast);
  const tasksApi = useTasks(initialData?.tasks ?? [], showToast);
  const notesApi = useNotes(initialData?.notes ?? [], showToast);
  const projectsApi = useProjects(initialData?.projects ?? [], showToast);
  const promptsApi = usePrompts(initialData?.prompts ?? [], showToast);
  const automationsApi = useAutomations(initialData?.automations ?? [], showToast);
  const goalsApi = useGoals(initialData?.goals ?? [], showToast);
  const researchApi = useResearch(initialData?.research ?? [], showToast);
  const resourcesApi = useResources(initialData?.resources ?? [], showToast);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // 纯静态导出（Tauri）没有服务端直出，bootstrap 完成前用于避免闪一下空状态
  const [isBootstrapping, setIsBootstrapping] = useState(initialData === null);
  const { reload: reloadBookmarks, replace: replaceBookmarks } = bookmarksApi;
  const { reload: reloadTasks, replace: replaceTasks } = tasksApi;
  const { reload: reloadNotes, replace: replaceNotes } = notesApi;
  const { reload: reloadProjects, replace: replaceProjects } = projectsApi;
  const { reload: reloadPrompts, replace: replacePrompts } = promptsApi;
  const { reload: reloadAutomations, replace: replaceAutomations } = automationsApi;
  const { reload: reloadGoals, replace: replaceGoals } = goalsApi;
  const { reload: reloadResearch, replace: replaceResearch } = researchApi;
  const { reload: reloadResources, replace: replaceResources } = resourcesApi;
  const { prompts } = promptsApi;

  // 专注结束后刷新任务列表，让卡片上的累计时长立即更新
  useEffect(() => {
    setFocusRecordedHandler(() => {
      void reloadTasks();
    });
    return () => setFocusRecordedHandler(null);
  }, [reloadTasks]);

  /**
   * 首屏数据兜底：Web 端由服务端直出 initialData 对象；
   * Tauri 纯静态包没有服务端，入口传 null，挂载后由客户端向适配器要全量数据。
   * 用 null 而非“数组全空”判断，避免用户真的清空工作台后每次刷新都多发 5 个请求。
   */
  const needsBootstrap = initialData === null;

  useEffect(() => {
    if (!needsBootstrap) return;
    let cancelled = false;

    (async () => {
      try {
        const data = await getDataAdapter().bootstrap();
        if (cancelled) return;
        replaceBookmarks(data.bookmarks);
        replaceTasks(data.tasks);
        replaceNotes(data.notes);
        replaceProjects(data.projects);
        replacePrompts(data.prompts);
        replaceAutomations(data.automations);
        replaceGoals(data.goals);
        replaceResearch(data.research);
        replaceResources(data.resources);
      } catch (error) {
        if (!cancelled) showToast(errorMessage(error, "加载初始数据失败"), "error");
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    needsBootstrap,
    replaceBookmarks,
    replaceTasks,
    replaceNotes,
    replaceProjects,
    replacePrompts,
    replaceAutomations,
    replaceGoals,
    replaceResearch,
    replaceResources,
    showToast,
  ]);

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
   * 若提示词库里存在占位符模板则自动套入，最后复制到剪贴板。
   * 支持 {{context}}（整段）以及 {{branch}} / {{commits}} / {{tree}} / {{diff}} 细粒度变量。
   */
  const packProjectContext = useCallback(
    async (project: Project) => {
      try {
        const context = await getDataAdapter().projects.context(project.id);
        const placeholder = /\{\{(context|branch|commits|tree|diff)\}\}/;
        const template = prompts.find((prompt) => placeholder.test(prompt.prompt));

        let text = template ? template.prompt : context.text;
        if (template) {
          const values: Record<string, string> = {
            "{{context}}": context.text,
            "{{branch}}": context.branch ?? "",
            "{{commits}}": context.recentCommits,
            "{{tree}}": context.tree,
            "{{diff}}": context.stagedDiff,
          };
          for (const [token, value] of Object.entries(values)) {
            text = text.replaceAll(token, value);
          }
        }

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
        reloadAutomations(),
        reloadGoals(),
        reloadResearch(),
        reloadResources(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    reloadBookmarks,
    reloadTasks,
    reloadNotes,
    reloadProjects,
    reloadPrompts,
    reloadAutomations,
    reloadGoals,
    reloadResearch,
    reloadResources,
  ]);

  return {
    ...bookmarksApi,
    ...tasksApi,
    ...notesApi,
    ...projectsApi,
    ...promptsApi,
    automationsApi,
    goalsApi,
    researchApi,
    resourcesApi,
    toasts,
    isRefreshing,
    isBootstrapping,
    fetchAll,
    showToast,
    copyText,
    packProjectContext,
  };
}
