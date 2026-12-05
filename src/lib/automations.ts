import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Automation, AutomationHealth, ListeningPort } from "@/types/workbench";
import { expandHomePath } from "./git";
import { listListeningPorts } from "./ports";
import { findLatestFile } from "./recent-files";

const HEARTBEAT_DIR = path.join(os.homedir(), ".workbench", "heartbeats");

function parseTime(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp).toISOString();
}

/**
 * 健康判定（纯函数）：
 * - 手动暂停 → paused
 * - 按需任务 → on_demand（不参与节律考核）
 * - 从未观测 → gray
 * - ≤1.5x 间隔绿；>1.5x 黄；>3x 红
 */
export function evaluateAutomationHealth(
  item: Pick<Automation, "enabled" | "on_demand" | "cadence_minutes" | "last_run_at" | "observed_at">,
  now: Date = new Date()
): AutomationHealth {
  if (item.enabled === 0) return "paused";
  if (item.on_demand === 1) return "on_demand";

  const last = item.observed_at || item.last_run_at;
  if (!last) return "gray";
  const timestamp = Date.parse(last);
  if (Number.isNaN(timestamp) || item.cadence_minutes <= 0) return "gray";

  const elapsedMinutes = (now.getTime() - timestamp) / 60000;
  if (elapsedMinutes <= item.cadence_minutes * 1.5) return "green";
  if (elapsedMinutes <= item.cadence_minutes * 3) return "yellow";
  return "red";
}

interface ProbeObservation {
  observed_at?: string;
  observed_output?: string;
  probe_error?: string;
}

async function probeHeartbeat(item: Automation): Promise<ProbeObservation> {
  const name = item.target.trim();
  if (!name) return { probe_error: "未配置心跳名" };
  const file = path.join(HEARTBEAT_DIR, `${name}.json`);

  try {
    const stat = await fs.promises.stat(file);
    const raw = await fs.promises.readFile(file, "utf8");
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { probe_error: "心跳文件不是合法 JSON" };
    }
    return {
      observed_at:
        parseTime(payload.lastRunAt) ||
        parseTime(payload.last_run_at) ||
        parseTime(payload.updatedAt) ||
        stat.mtime.toISOString(),
      observed_output:
        (typeof payload.summary === "string" && payload.summary) ||
        (typeof payload.output === "string" && payload.output) ||
        (typeof payload.message === "string" && payload.message) ||
        undefined,
    };
  } catch {
    return {
      probe_error: `未找到心跳文件 ${file}`,
    };
  }
}

async function probeDirMtime(item: Automation): Promise<ProbeObservation> {
  if (!item.target.trim()) return { probe_error: "未配置产出目录" };
  const latest = await findLatestFile(expandHomePath(item.target), { maxDepth: 2 });
  if (!latest) return { probe_error: "目录为空或不可读" };
  return {
    observed_at: latest.mtime,
    observed_output: `最近产出：${latest.name}`,
  };
}

function probePort(item: Automation, ports: ListeningPort[]): ProbeObservation {
  const port = Number(item.target);
  if (!Number.isInteger(port) || port <= 0) return { probe_error: "未配置有效端口" };
  const listener = ports.find((entry) => entry.port === port);
  if (!listener) return { probe_error: `端口 ${port} 未在监听` };
  return {
    observed_at: new Date().toISOString(),
    observed_output: `${listener.process} 正在监听 :${port}`,
  };
}

/**
 * 实时探测并合并健康状态。
 * 只读：探针不改动任何文件，也不读取密钥内容。
 */
export async function listAutomationsWithHealth(
  items: Automation[],
  now: Date = new Date()
): Promise<Automation[]> {
  const needsPorts = items.some(
    (item) => item.probe === "port" && item.enabled === 1 && item.on_demand === 0
  );
  // 端口探针一次扫完，避免每条自动化各 fork 一次 lsof
  const ports = needsPorts ? await listListeningPorts().catch(() => []) : [];

  return Promise.all(
    items.map(async (item) => {
      let observation: ProbeObservation = {};
      if (item.probe === "dir_mtime") observation = await probeDirMtime(item);
      else if (item.probe === "port") observation = probePort(item, ports);
      else observation = await probeHeartbeat(item);

      const observed = {
        ...item,
        observed_at: observation.observed_at ?? null,
        observed_output: observation.observed_output ?? null,
        probe_error: observation.probe_error ?? null,
      };
      return {
        ...observed,
        health: evaluateAutomationHealth(observed, now),
      };
    })
  );
}

/** 导出心跳目录，供文档 / Tauri 实现参考 */
export const WORKBENCH_HEARTBEAT_DIR = HEARTBEAT_DIR;

export function heartbeatPath(name: string): string {
  return path.join(HEARTBEAT_DIR, `${name}.json`);
}
