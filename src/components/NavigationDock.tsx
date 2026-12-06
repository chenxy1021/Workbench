"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  FolderGit2,
  Activity,
  Kanban,
  KeyRound,
  Settings,
} from "lucide-react";
import { NavTab } from "@/types/workbench";

interface NavigationDockProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  /** 自动化红 / 黄异常数 */
  automationAlerts?: number;
  /** 7 天内到期（含已过期）资源数 */
  resourceAlerts?: number;
}

export function NavigationDock({
  activeTab,
  onChangeTab,
  automationAlerts,
  resourceAlerts,
}: NavigationDockProps) {
  const tabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "dashboard", label: "仪表盘", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "projects", label: "项目", icon: <FolderGit2 className="w-4 h-4" /> },
    {
      id: "automations",
      label: "监测",
      icon: <Activity className="w-4 h-4" />,
      badge: automationAlerts,
    },
    { id: "kanban", label: "任务看板", icon: <Kanban className="w-4 h-4" /> },
    {
      id: "resources",
      label: "资源",
      icon: <KeyRound className="w-4 h-4" />,
      badge: resourceAlerts,
    },
    { id: "workspace", label: "设置", icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
      <nav className="glass-panel px-3 py-2 rounded-2xl flex items-center gap-1.5 shadow-[0_20px_50px_var(--shadow-strong)] border border-line">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                isActive
                  ? "text-fg-strong"
                  : "text-fg-muted hover:text-fg hover:bg-surface-1"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeDockIndicator"
                  className="absolute inset-0 bg-surface-3 rounded-xl border border-line-strong shadow-sm"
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
                      ? "bg-red-500/20 text-red-300 border border-red-500/30"
                      : "bg-red-500/15 text-red-300"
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
