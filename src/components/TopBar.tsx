"use client";

import React, { useState, useEffect } from "react";
import { Search, Cpu, HardDrive, Maximize2, Minimize2, RefreshCw } from "lucide-react";
import { SystemStats } from "@/types/workbench";

interface TopBarProps {
  onOpenCommand: () => void;
  systemStats: SystemStats | null;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export function TopBar({ onOpenCommand, systemStats, onRefresh, isRefreshing }: TopBarProps) {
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
    <header className="sticky top-0 z-40 w-full backdrop-blur-2xl bg-[#030305]/70 border-b border-white/[0.08] px-4 md:px-8 py-2.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* macOS Traffic Dots + Title */}
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]/80 shadow-[0_0_6px_rgba(255,95,86,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
            <span className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]/80 shadow-[0_0_6px_rgba(255,189,46,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
            <span className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]/80 shadow-[0_0_6px_rgba(39,201,63,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer" />
          </div>

          <div className="h-3.5 w-[1px] bg-white/10" />

          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs tracking-wider bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent">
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
          className="flex-1 max-w-sm hidden sm:flex items-center justify-between px-3.5 py-1.5 rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.08] hover:border-white/20 text-xs text-white/50 active:scale-[0.99] transition-all group shadow-inner"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-white/40 group-hover:text-blue-400 transition-colors" />
            <span className="group-hover:text-white/80 transition-colors text-[11px]">搜索书签、笔记、指令……</span>
          </div>
          <kbd className="flex items-center gap-0.5 text-[10px] font-mono bg-white/[0.08] px-1.5 py-0.5 rounded border border-white/10 text-white/60">
            <span>⌘</span>
            <span>K</span>
          </kbd>
        </button>

        {/* Right: Metrics + Clock + Tools */}
        <div className="flex items-center gap-3">
          {systemStats && (
            <div className="hidden lg:flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs">
                <Cpu className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-white/40 text-[11px]">处理器</span>
                <span className="num-tabular font-medium text-white/90 text-xs">{cpuPercent}%</span>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-white/40 text-[11px]">内存</span>
                <span className="num-tabular font-medium text-white/90 text-xs">{memPercent}%</span>
              </div>
            </div>
          )}

          {/* Clock */}
          <div className="flex flex-col items-end">
            <span className="num-tabular text-xs font-semibold text-white/90">
              {currentTime || "00:00:00"}
            </span>
            <span className="text-[10px] text-white/40 font-medium">
              {currentDate || "12月6日"}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-white/10" />

          {/* Action buttons */}
          <button
            onClick={onRefresh}
            title="刷新数据"
            disabled={isRefreshing}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-white/60 hover:text-white active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-400" : ""}`} />
          </button>

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "退出全屏" : "进入全屏"}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-white/60 hover:text-white active:scale-95 transition-all"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
