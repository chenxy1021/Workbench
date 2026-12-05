import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { expandHomePath } from "./git";
import { ListeningPort, Project } from "@/types/workbench";

const execFileAsync = promisify(execFile);

const LSOF_TIMEOUT_MS = 3000;
const CWD_TIMEOUT_MS = 1200;
const MAX_BUFFER = 1024 * 1024;
/** 只展示用户态端口，过滤 1024 以下的系统保留端口 */
const MIN_PORT = 1024;

/**
 * 常见开发服务器端口。列表之外的端口只有在工作目录命中 projects 时才展示，
 * 避免把 Electron / 系统服务的随机端口全部塞进雷达。
 */
const DEV_PORTS = new Set([
  1234, 1313, 1420, 24678, 3000, 3001, 3002, 3003, 4000, 4173, 4200, 4321, 5001, 5173,
  5174, 5175, 5500, 6006, 7700, 8000, 8001, 8008, 8080, 8081, 8082, 8888, 9000, 9001,
  9090, 9200,
]);

/**
 * macOS AirPlay 接收器会占用 5000 / 7000，且进程名不直观；
 * 这两个端口只在工作目录命中工程时展示，同时 kill 接口保护系统进程。
 */
const SYSTEM_PROCESSES = new Set([
  "ControlCe",
  "ControlCenter",
  "rapportd",
  "sharingd",
  "mDNSResponder",
]);

export function isDevPort(port: number): boolean {
  return DEV_PORTS.has(port);
}

/** lsof -F pcn 的原始记录 */
export interface RawListener {
  pid: number;
  process: string;
  port: number;
}

/**
 * 解析 `lsof -nP -iTCP -sTCP:LISTEN -F pcn` 的输出。
 * 每行以字段字母开头：p=pid，c=命令名，n=地址（可能有多个，如 IPv4/IPv6）。
 */
export function parseLsofListeners(stdout: string): RawListener[] {
  const listeners: RawListener[] = [];
  const seen = new Set<string>();
  let pid = 0;
  let process = "";

  for (const line of stdout.split("\n")) {
    if (!line) continue;
    const tag = line[0];
    const value = line.slice(1);

    if (tag === "p") {
      pid = Number(value);
      process = "";
    } else if (tag === "c") {
      process = value;
    } else if (tag === "n" && pid > 0) {
      // 地址形如 *:3000 / 127.0.0.1:8080 / [::1]:5173
      const colon = value.lastIndexOf(":");
      const port = Number(value.slice(colon + 1));
      if (!Number.isInteger(port) || port < MIN_PORT || port > 65535) continue;
      const key = `${pid}:${port}`;
      if (seen.has(key)) continue;
      seen.add(key);
      listeners.push({ pid, process: process || "unknown", port });
    }
  }

  return listeners.sort((a, b) => a.port - b.port);
}

/** 判断 child 是否位于 parent 目录之内（含等于） */
export function isPathInside(child: string, parent: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/** 按工作目录把端口挂到 projects 列表上；命中多个时取路径最长的（最具体的）项目 */
export function matchProject(
  cwd: string | undefined,
  projects: Project[]
): Project | undefined {
  if (!cwd) return undefined;
  const normalized = path.resolve(expandHomePath(cwd));

  let best: Project | undefined;
  let bestLength = -1;
  for (const project of projects) {
    const root = path.resolve(expandHomePath(project.path));
    if (isPathInside(normalized, root) && root.length > bestLength) {
      best = project;
      bestLength = root.length;
    }
  }
  return best;
}

/** 每次传给 lsof 的 PID 数量；多个 PID 一次查完，避免为每个端口 fork 一个进程 */
const CWD_BATCH_SIZE = 50;

/** 解析 `lsof -a -p p1,p2 -d cwd -Fn`：p 行切换当前进程，n 行是工作目录 */
export function parseLsofCwds(stdout: string): Map<number, string> {
  const result = new Map<number, string>();
  let currentPid = 0;

  for (const line of stdout.split("\n")) {
    if (line.startsWith("p")) {
      const pid = Number(line.slice(1));
      currentPid = Number.isInteger(pid) && pid > 0 ? pid : 0;
    } else if (line.startsWith("n") && currentPid > 0 && line.length > 1) {
      if (!result.has(currentPid)) result.set(currentPid, line.slice(1));
    }
  }

  return result;
}

/** 批量读取进程工作目录；权限不足或进程已退出时静默跳过 */
async function readCwds(pids: number[]): Promise<Map<number, string>> {
  const result = new Map<number, string>();

  for (let index = 0; index < pids.length; index += CWD_BATCH_SIZE) {
    const batch = pids.slice(index, index + CWD_BATCH_SIZE);
    try {
      const { stdout } = await execFileAsync(
        "lsof",
        ["-a", "-p", batch.join(","), "-d", "cwd", "-Fn"],
        { timeout: CWD_TIMEOUT_MS, maxBuffer: MAX_BUFFER, windowsHide: true }
      );
      for (const [pid, cwd] of parseLsofCwds(String(stdout))) {
        result.set(pid, cwd);
      }
    } catch {
      // lsof 在无匹配进程时以非零退出，忽略这一批即可
    }
  }

  return result;
}

/**
 * 扫描本机正在监听的开发端口，并把工作目录命中 projects 的进程标注出来。
 * 只读取状态，不修改系统。
 */
async function scanRawListeners(): Promise<RawListener[]> {
  const { stdout } = await execFileAsync(
    "lsof",
    ["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pcn"],
    { timeout: LSOF_TIMEOUT_MS, maxBuffer: MAX_BUFFER, windowsHide: true }
  );
  return parseLsofListeners(String(stdout));
}

export async function listListeningPorts(projects: Project[] = []): Promise<ListeningPort[]> {
  const raw = await scanRawListeners();
  const pids = [...new Set(raw.map((item) => item.pid))];
  const cwdByPid = await readCwds(pids);

  return raw.flatMap((item) => {
    const cwd = cwdByPid.get(item.pid);
    const project = matchProject(cwd, projects);
    // 常见开发端口，或工作目录命中了已录入工程，才认为值得展示
    if (!project && !isDevPort(item.port)) return [];
    return [
      {
        port: item.port,
        pid: item.pid,
        process: item.process,
        cwd,
        projectId: project?.id,
        projectName: project?.name,
        url: `http://localhost:${item.port}`,
      },
    ];
  });
}

/**
 * 释放端口：只终止当前确实在监听、且不是本服务进程的 PID。
 * 使用 process.kill 而非 shell 命令，避免把 PID 拼进命令行。
 */
export async function killListeningProcess(pid: number): Promise<void> {
  if (!Number.isInteger(pid) || pid <= 1) {
    throw new Error("非法的进程 ID");
  }
  if (pid === process.pid) {
    throw new Error("拒绝终止当前工作台服务进程");
  }

  const listener = (await scanRawListeners()).find((item) => item.pid === pid);
  if (!listener) {
    throw new Error("该进程已不在监听状态");
  }
  if (SYSTEM_PROCESSES.has(listener.process)) {
    throw new Error(`拒绝终止系统进程：${listener.process}`);
  }

  process.kill(pid, "SIGTERM");
}
