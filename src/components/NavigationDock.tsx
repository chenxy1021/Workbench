"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  LayoutGrid,
  Compass,
  CheckSquare,
  FileCode2,
  FolderGit2,
  Sparkles,
} from "lucide-react";

export type NavTab = "dashboard" | "launcher" | "kanban" | "notes" | "workspace";

interface NavigationDockProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  taskCount?: number;
  noteCount?: number;
}

export function NavigationDock({
  activeTab,
  onChangeTab,
  taskCount,
  noteCount,
}: NavigationDockProps) {
  const tabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: "dashboard",
      label: "仪表盘",
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: "launcher",
      label: "快捷启动",
      icon: <Compass className="w-4 h-4" />,
    },
    {
      id: "kanban",
      label: "待办看板",
      icon: <CheckSquare className="w-4 h-4" />,
      badge: taskCount,
    },
    {
      id: "notes",
      label: "速记与代码",
      icon: <FileCode2 className="w-4 h-4" />,
      badge: noteCount,
    },
    {
      id: "workspace",
      label: "项目与AI",
      icon: <FolderGit2 className="w-4 h-4" />,
    },
  ];

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
      <nav className="glass-panel px-3 py-2 rounded-2xl flex items-center gap-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.7)] border border-white/10">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                isActive
                  ? "text-white"
                  : "text-white/50 hover:text-white/80 hover:bg-white/[0.04]"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeDockIndicator"
                  className="absolute inset-0 bg-white/[0.12] rounded-xl border border-white/20 shadow-sm"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                />
              )}

              <span className={`relative z-10 transition-transform ${isActive ? "text-blue-400 scale-110" : ""}`}>
                {tab.icon}
              </span>
              <span className="relative z-10">{tab.label}</span>

              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`relative z-10 text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isActive
                      ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      : "bg-white/10 text-white/60"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
