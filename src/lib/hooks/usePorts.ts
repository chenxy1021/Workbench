"use client";

import { useSyncExternalStore } from "react";
import { ListeningPort } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

/**
 * 本机端口雷达：8 秒轮询一次，多个组件共享同一份快照与定时器，
 * 避免仪表盘与工程页各自扫描 lsof。
 */
const POLL_INTERVAL_MS = 8000;
const EMPTY: ListeningPort[] = [];

let snapshot: ListeningPort[] = EMPTY;
const listeners = new Set<() => void>();

const globalStore = globalThis as typeof globalThis & {
  __workbenchPortsStore?: { timer?: ReturnType<typeof setInterval> };
};
const store = (globalStore.__workbenchPortsStore ??= {});

function emit() {
  listeners.forEach((listener) => listener());
}

async function load() {
  try {
    snapshot = await getDataAdapter().system.ports();
    emit();
  } catch {
    // lsof 不可用或瞬时失败时保留上一次快照
  }
}

function ensurePolling() {
  if (store.timer) return;
  void load();
  store.timer = setInterval(() => {
    void load();
  }, POLL_INTERVAL_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensurePolling();
  return () => {
    listeners.delete(listener);
  };
}

export function usePorts() {
  const ports = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);

  return {
    ports,
    refresh: load,
    kill: async (pid: number) => {
      await getDataAdapter().system.killPort(pid);
      await load();
    },
  };
}
