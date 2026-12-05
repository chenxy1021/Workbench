"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AmbientBackground } from "@/components/AmbientBackground";
import { TopBar } from "@/components/TopBar";
import { NavigationDock } from "@/components/NavigationDock";
import { CommandPalette } from "@/components/CommandPalette";
import { DashboardView } from "@/components/views/DashboardView";
import { LauncherView } from "@/components/views/LauncherView";
import { KanbanView } from "@/components/views/KanbanView";
import { NotesView } from "@/components/views/NotesView";
import { WorkspaceView } from "@/components/views/WorkspaceView";
import { TodayView } from "@/components/views/TodayView";
import { ProjectsHubView } from "@/components/views/ProjectsHubView";
import { AutomationsView } from "@/components/views/AutomationsView";
import { GoalsView } from "@/components/views/GoalsView";
import { ResearchView } from "@/components/views/ResearchView";
import { ResourcesView } from "@/components/views/ResourcesView";
import { MulticaTasksView } from "@/components/views/MulticaTasksView";
import { ContentCalendarView } from "@/components/views/ContentCalendarView";
import { ToastContainer } from "@/components/Toast";
import { ItemDetailDrawer } from "@/components/ItemDetailDrawer";
import { useWorkbench } from "@/lib/useWorkbench";
import { getExpiringResources } from "@/lib/resources";
import { DetailItem, NavTab, WorkbenchInitialData } from "@/types/workbench";

export function WorkbenchClient({ initialData }: { initialData: WorkbenchInitialData | null }) {
  const [activeTab, setActiveTab] = useState<NavTab>("today");
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [commandSession, setCommandSession] = useState(0);
  const [detail, setDetail] = useState<DetailItem | null>(null);

  const {
    bookmarks,
    tasks,
    notes,
    projects,
    prompts,
    projectGit,
    projectGitError,
    projectProgress,
    gitRefreshingIds,
    isRefreshing,
    isBootstrapping,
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
    updateProject,
    deleteProject,
    addPrompt,
    deletePrompt,
    automationsApi,
    goalsApi,
    researchApi,
    resourcesApi,
    showToast,
    copyText,
    packProjectContext,
  } = useWorkbench(initialData);

  const automationAlerts = automationsApi.automations.filter(
    (item) => item.health === "red" || item.health === "yellow"
  ).length;
  const resourceAlerts = getExpiringResources(resourcesApi.resources).length;

  const openCommand = () => {
    // 每次唤出都换一个 key，让命令面板以干净的搜索状态重新挂载
    setCommandSession((n) => n + 1);
    setIsCommandOpen(true);
  };

  return (
    <div className="relative min-h-screen">
      <AmbientBackground />
      <ToastContainer toasts={toasts} />

      <TopBar onOpenCommand={openCommand} onRefresh={fetchAll} isRefreshing={isRefreshing} />

      {isBootstrapping && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-canvas/60 backdrop-blur-sm">
          <div className="glass-panel rounded-2xl border border-line px-5 py-3 text-sm text-fg-muted">
            正在加载工作台…
          </div>
        </div>
      )}

      <main className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 pt-8">
        <AnimatePresence mode="wait">
          {activeTab === "today" && (
            <motion.div
              key="today"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <TodayView
                tasks={tasks}
                projects={projects}
                automations={automationsApi.automations}
                resources={resourcesApi.resources}
                onUpdateTask={updateTask}
                onUpdateProject={updateProject}
                onNavigateTab={setActiveTab}
                onOpenDetail={setDetail}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "projects" && (
            <motion.div
              key="projects"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ProjectsHubView
                projects={projects}
                tasks={tasks}
                prompts={prompts}
                projectGit={projectGit}
                projectGitError={projectGitError}
                projectProgress={projectProgress}
                gitRefreshingIds={gitRefreshingIds}
                onOpenProject={openProject}
                onAddProject={addProject}
                onUpdateProject={updateProject}
                onDeleteProject={deleteProject}
                onAddPrompt={addPrompt}
                onDeletePrompt={deletePrompt}
                onRefreshGit={refreshProjectGit}
                onAddTask={addTask}
                onUpdateTask={updateTask}
                onDeleteTask={deleteTask}
                onOpenDetail={setDetail}
                onPackContext={packProjectContext}
                onRefreshAll={fetchAll}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "automations" && (
            <motion.div
              key="automations"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <AutomationsView
                automations={automationsApi.automations}
                onUpdate={automationsApi.update}
                onCreate={automationsApi.create}
                onRemove={automationsApi.remove}
                onRefresh={automationsApi.reload}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "goals" && (
            <motion.div
              key="goals"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <GoalsView
                goals={goalsApi.goals}
                projects={projects}
                onCreate={goalsApi.create}
                onUpdate={goalsApi.update}
                onRemove={goalsApi.remove}
                onOpenProject={() => setActiveTab("projects")}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "research" && (
            <motion.div
              key="research"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ResearchView
                research={researchApi.research}
                onCreate={researchApi.create}
                onUpdate={researchApi.update}
                onRemove={researchApi.remove}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "resources" && (
            <motion.div
              key="resources"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ResourcesView
                resources={resourcesApi.resources}
                projects={projects}
                onRefreshPorts={fetchAll}
                onCreate={resourcesApi.create}
                onUpdate={resourcesApi.update}
                onRemove={resourcesApi.remove}
                onCopy={copyText}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === "dashboard" && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <DashboardView
                bookmarks={bookmarks}
                tasks={tasks}
                notes={notes}
                projects={projects}
                onOpenBookmark={openBookmark}
                onToggleTask={(task) =>
                  updateTask({
                    id: task.id,
                    status: task.status === "done" ? "todo" : "done",
                  })
                }
                onOpenProject={openProject}
                onNavigateTab={setActiveTab}
                onOpenDetail={setDetail}
                onNotify={showToast}
                onRefreshAll={fetchAll}
              />
            </motion.div>
          )}

          {activeTab === "launcher" && (
            <motion.div
              key="launcher"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <LauncherView
                bookmarks={bookmarks}
                onOpenBookmark={openBookmark}
                onAddBookmark={addBookmark}
                onDeleteBookmark={deleteBookmark}
                onOpenDetail={setDetail}
              />
            </motion.div>
          )}

          {activeTab === "kanban" && (
            <motion.div
              key="kanban"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <KanbanView
                tasks={tasks}
                projects={projects}
                onAddTask={addTask}
                onUpdateTask={updateTask}
                onDeleteTask={deleteTask}
                onOpenDetail={setDetail}
              />
            </motion.div>
          )}

          {activeTab === "notes" && (
            <motion.div
              key="notes"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <NotesView
                notes={notes}
                onAddNote={addNote}
                onUpdateNote={updateNote}
                onDeleteNote={deleteNote}
                onOpenDetail={setDetail}
              />
            </motion.div>
          )}

          {activeTab === "multica" && (
            <motion.div
              key="multica"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <MulticaTasksView onNotify={showToast} />
            </motion.div>
          )}

          {activeTab === "content-calendar" && (
            <motion.div
              key="content-calendar"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ContentCalendarView tasks={tasks} onOpenDetail={setDetail} />
            </motion.div>
          )}

          {activeTab === "workspace" && (
            <motion.div
              key="workspace"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <WorkspaceView
                projects={projects}
                tasks={tasks}
                prompts={prompts}
                projectProgress={projectProgress}
                onUpdateProject={updateProject}
                projectGit={projectGit}
                projectGitError={projectGitError}
                gitRefreshingIds={gitRefreshingIds}
                onOpenProject={openProject}
                onAddProject={addProject}
                onDeleteProject={deleteProject}
                onAddPrompt={addPrompt}
                onDeletePrompt={deletePrompt}
                onRefreshGit={refreshProjectGit}
                onOpenDetail={setDetail}
                onPackContext={packProjectContext}
                onRefreshAll={fetchAll}
                onNotify={showToast}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <NavigationDock
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        automationAlerts={automationAlerts}
        resourceAlerts={resourceAlerts}
      />

      <CommandPalette
        key={commandSession}
        isOpen={isCommandOpen}
        onOpen={openCommand}
        onClose={() => setIsCommandOpen(false)}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsCommandOpen(false);
        }}
        bookmarks={bookmarks}
        tasks={tasks}
        notes={notes}
        projects={projects}
        onOpenProject={openProject}
        onOpenBookmark={openBookmark}
        onAddTask={addTask}
        onAddNote={addNote}
        onCreateResearch={researchApi.create}
        onRefreshAll={fetchAll}
        onOpenDetail={setDetail}
        onNotify={showToast}
      />

      <ItemDetailDrawer
        detail={detail}
        onClose={() => setDetail(null)}
        onUpdateTask={updateTask}
        onUpdateNote={updateNote}
        onDeleteTask={deleteTask}
        onDeleteNote={deleteNote}
        onDeleteBookmark={deleteBookmark}
        onDeleteProject={deleteProject}
        onOpenBookmark={openBookmark}
        onOpenProject={openProject}
        onCopy={copyText}
      />
    </div>
  );
}
