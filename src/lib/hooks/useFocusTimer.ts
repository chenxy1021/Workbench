"use client";

import { useSyncExternalStore } from "react";
import { getDataAdapter } from "@/lib/data-adapter";

/**
 * 全局专注计时器：组件只订阅快照，计时与上报都放在模块级 store。
 * TopBar 显示倒计时胶囊，Kanban 卡片负责启动；结束时自动写入 focus_sessions。
 */
export interface FocusSnapshot {
  active: boolean;
  taskId: number | null;
  taskTitle: string;
  totalSeconds: number;
  remainingSeconds: number;
  startedAt: number | null;
}

const IDLE: FocusSnapshot = {
  active: false,
  taskId: null,
  taskTitle: "",
  totalSeconds: 0,
  remainingSeconds: 0,
  startedAt: null,
};

const MIN_RECORD_SECONDS = 60;

interface RunningSession {
  taskId: number;
  taskTitle: string;
  totalSeconds: number;
  startedAt: number;
}

let session: RunningSession | null = null;
let snapshot: FocusSnapshot = IDLE;
let timer: ReturnType<typeof setInterval> | null = null;
let onRecorded: (() => void) | null = null;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function publish(remainingSeconds: number) {
  if (!session) {
    snapshot = IDLE;
  } else {
    snapshot = {
      active: true,
      taskId: session.taskId,
      taskTitle: session.taskTitle,
      totalSeconds: session.totalSeconds,
      remainingSeconds,
      startedAt: session.startedAt,
    };
  }
  emit();
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function tick() {
  if (!session) return;
  const elapsed = Math.floor((Date.now() - session.startedAt) / 1000);
  const remaining = Math.max(session.totalSeconds - elapsed, 0);
  publish(remaining);
  if (remaining <= 0) void finishFocus();
}

function ensureTimer() {
  if (timer) return;
  timer = setInterval(tick, 1000);
}

/** 注册专注写入成功后的回调（用于刷新任务卡片的累计时长） */
export function setFocusRecordedHandler(handler: (() => void) | null) {
  onRecorded = handler;
}

export function startFocus(task: { id: number; title: string }, minutes = 25) {
  stopTimer();
  const totalSeconds = Math.round(minutes * 60);
  session = {
    taskId: task.id,
    taskTitle: task.title,
    totalSeconds,
    startedAt: Date.now(),
  };
  publish(totalSeconds);
  ensureTimer();
}

/** 结束专注：只记录满 1 分钟的部分，避免误点产生噪音数据 */
export async function finishFocus() {
  if (!session) return;
  const elapsed = Math.min(
    session.totalSeconds,
    Math.floor((Date.now() - session.startedAt) / 1000)
  );
  const { taskId } = session;

  stopTimer();
  session = null;
  publish(0);

  if (elapsed < MIN_RECORD_SECONDS) return;
  try {
    await getDataAdapter().focus.record(taskId, elapsed);
    onRecorded?.();
  } catch {
    // 记录失败不阻塞界面；下次专注继续重试
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatFocusDuration(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  if (value < 60) return `${value} 秒`;
  const minutes = Math.round(value / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`;
}

export function formatClock(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(value / 60);
  const rest = value % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function useFocusTimer(): FocusSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => IDLE);
}
