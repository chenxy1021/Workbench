"use client";

import { useSyncExternalStore } from "react";
import { ApiResponse, SystemStats } from "@/types/workbench";

/**
 * 系统 CPU / 内存状态是唯一的高频轮询数据（6 秒一次）。
 * 用模块级外部 store + useSyncExternalStore 共享同一份快照：
 * - 只有订阅它的组件（顶栏、仪表盘监控卡片）会因刷新而重渲染；
 * - 多个组件订阅时只保留一个定时器；
 * - 总览页与其它业务视图不再被系统指标刷新牵连。
 */
const POLL_INTERVAL_MS = 6000;

let snapshot: SystemStats | null = null;
const listeners = new Set<() => void>();

const globalStore = globalThis as typeof globalThis & {
  __workbenchStatsStore?: { timer?: ReturnType<typeof setInterval> };
};
const store = (globalStore.__workbenchStatsStore ??= {});

function emit() {
  listeners.forEach((listener) => listener());
}

async function poll() {
  try {
    const res = await fetch("/api/system/stats");
    const json: ApiResponse<SystemStats> = await res.json();
    if (json.success && json.data) {
      snapshot = json.data;
      emit();
    }
  } catch {
    // 网络抖动时保留上一次快照，下一次轮询自动重试
  }
}

function ensurePolling() {
  if (store.timer) return;
  void poll();
  store.timer = setInterval(() => {
    void poll();
  }, POLL_INTERVAL_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensurePolling();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SystemStats | null {
  return snapshot;
}

function getServerSnapshot(): SystemStats | null {
  return null;
}

export function useSystemStats(): SystemStats | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
