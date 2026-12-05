"use client";

import React, { useState, useEffect } from "react";
import { Search, Cpu, HardDrive, Maximize2, Minimize2, RefreshCw, Timer, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useSystemStats } from "@/lib/hooks/useSystemStats";
import { finishFocus, formatClock, useFocusTimer } from "@/lib/hooks/useFocusTimer";

interface TopBarProps {
  onOpenCommand: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export function TopBar({ onOpenCommand, onRefresh, isRefreshing }: TopBarProps) {
  // 顶栏只订阅系统指标与专注计时器，不参与业务数据的重渲染
  const systemStats = useSystemStats();
  const focus = useFocusTimer();
  const [currentTime, setCurrentTime] = useState("");
  const [currentDate, setCurrentDate] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setCurrentDate(
        now.toLocaleDateString("zh-CN", {
          month: "short",
          day: "numeric",
          weekday: "short",
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  const cpuPercent = systemStats?.cpu?.usagePercent ?? 0;
  const memPercent = systemStats?.memory?.usagePercent ?? 0;

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-2xl bg-header border-b border-line-subtle px-4 md:px-8 py-2.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* macOS Traffic Dots + Title */}
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]/80 shadow-[0_0_6px_rgba(255,95,86,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
            <span className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]/80 shadow-[0_0_6px_rgba(255,189,46,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
            <span className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]/80 shadow-[0_0_6px_rgba(39,201,63,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
          </div>

          <div className="h-3.5 w-[1px] bg-surface-3" />

          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs tracking-wider text-fg-strong">
              工作台
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">
              专业版
            </span>
          </div>
        </div>

        {/* Center: Command Palette Trigger */}
        <button
          onClick={onOpenCommand}
          className="flex-1 max-w-sm hidden sm:flex items-center justify-between px-3.5 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-2 border border-line-subtle hover:border-line-strong text-xs text-fg-muted active:scale-[0.99] transition-all group shadow-inner"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-fg-subtle group-hover:text-blue-400 transition-colors" />
            <span className="group-hover:text-fg transition-colors text-[11px]">搜索书签、笔记、指令……</span>
          </div>
          <kbd className="flex items-center gap-0.5 text-[10px] font-mono bg-surface-3 px-1.5 py-0.5 rounded border border-line text-fg-muted">
            <span>⌘</span>
            <span>K</span>
          </kbd>
        </button>

        {/* Right: Metrics + Clock + Tools */}
        <div className="flex items-center gap-3">
          {focus.active && (
            <button
              onClick={() => void finishFocus()}
              title={`结束「${focus.taskTitle}」的专注并记录`}
              className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 active:scale-95 transition-all"
            >
              <Timer className="w-3.5 h-3.5 animate-pulse" />
              <span className="num-tabular text-xs font-semibold">
                {formatClock(focus.remainingSeconds)}
              </span>
              <span className="hidden xl:inline text-[10px] text-emerald-200/70 max-w-[110px] truncate">
                {focus.taskTitle}
              </span>
              <X className="w-3 h-3 opacity-70" />
            </button>
          )}

          {systemStats && (
            <div className="hidden lg:flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-1 border border-line-subtle text-xs">
                <Cpu className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-fg-subtle text-[11px]">处理器</span>
                <span className="num-tabular font-medium text-fg-strong text-xs">{cpuPercent}%</span>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-1 border border-line-subtle text-xs">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-fg-subtle text-[11px]">内存</span>
                <span className="num-tabular font-medium text-fg-strong text-xs">{memPercent}%</span>
              </div>
            </div>
          )}

          {/* Clock */}
          <div className="flex flex-col items-end">
            <span className="num-tabular text-xs font-semibold text-fg-strong">
              {currentTime || "00:00:00"}
            </span>
            <span className="text-[10px] text-fg-subtle font-medium">
              {currentDate || "12月6日"}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-surface-3" />

          {/* Action buttons */}
          <ThemeToggle />

          <button
            onClick={onRefresh}
            title="刷新数据"
            disabled={isRefreshing}
            className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-400" : ""}`} />
          </button>

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "退出全屏" : "进入全屏"}
            className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-95 transition-all"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
