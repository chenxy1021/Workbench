"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { FolderGit2, CheckSquare } from "lucide-react";
import {
  AIPrompt,
  DetailItem,
  NewProjectInput,
  NewPromptInput,
  NewTaskInput,
  Project,
  ProjectGitStatus,
  ProjectProgress,
  Task,
} from "@/types/workbench";
import { WorkspaceView } from "./WorkspaceView";
import { KanbanView } from "./KanbanView";

type NotifyType = "success" | "error" | "info";

interface ProjectsHubViewProps {
  projects: Project[];
  tasks: Task[];
  prompts: AIPrompt[];
  projectGit: ProjectGitStatus[];
  projectGitError: string | null;
  projectProgress: ProjectProgress[];
  gitRefreshingIds: ReadonlySet<number>;
  onOpenProject: (proj: Project, app?: string) => void;
  onAddProject: (data: NewProjectInput) => void;
  onUpdateProject: (data: Partial<Project> & { id: number }) => void | Promise<void>;
  onDeleteProject: (id: number) => void;
  onAddPrompt: (data: NewPromptInput) => void;
  onDeletePrompt: (id: number) => void;
  onRefreshGit: (id: number) => void;
  onAddTask: (data: NewTaskInput) => void;
  onUpdateTask: (data: Partial<Task> & { id: number }) => void;
  onDeleteTask: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
  onPackContext?: (project: Project) => void;
  onRefreshAll?: () => void | Promise<void>;
  onNotify?: (text: string, type?: NotifyType) => void;
}

export function ProjectsHubView({
  projects,
  tasks,
  prompts,
  projectGit,
  projectGitError,
  projectProgress,
  gitRefreshingIds,
  onOpenProject,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onAddPrompt,
  onDeletePrompt,
  onRefreshGit,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onOpenDetail,
  onPackContext,
  onRefreshAll,
  onNotify,
}: ProjectsHubViewProps) {
  const [mode, setMode] = useState<"cards" | "board">("cards");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setMode("cards")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            mode === "cards"
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg border border-line-subtle"
          }`}
        >
          <FolderGit2 className="w-4 h-4" />
          项目卡片
        </button>
        <button
          onClick={() => setMode("board")}
          className={`px-4 py-2 rounded-xl text-xs font-medium active:scale-95 transition-all flex items-center gap-2 ${
            mode === "board"
              ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
              : "bg-surface-1 text-fg-muted hover:text-fg border border-line-subtle"
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          任务看板
        </button>
      </div>

      <motion.div key={mode} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        {mode === "cards" ? (
          <WorkspaceView
            projects={projects}
            tasks={tasks}
            prompts={prompts}
            projectGit={projectGit}
            projectGitError={projectGitError}
            projectProgress={projectProgress}
            gitRefreshingIds={gitRefreshingIds}
            onOpenProject={onOpenProject}
            onAddProject={onAddProject}
            onUpdateProject={onUpdateProject}
            onDeleteProject={onDeleteProject}
            onAddPrompt={onAddPrompt}
            onDeletePrompt={onDeletePrompt}
            onRefreshGit={onRefreshGit}
            onOpenDetail={onOpenDetail}
            onPackContext={onPackContext}
            onRefreshAll={onRefreshAll}
            onNotify={onNotify}
          />
        ) : (
          <KanbanView
            tasks={tasks}
            projects={projects}
            onAddTask={onAddTask}
            onUpdateTask={onUpdateTask}
            onDeleteTask={onDeleteTask}
            onOpenDetail={onOpenDetail}
          />
        )}
      </motion.div>
    </div>
  );
}
