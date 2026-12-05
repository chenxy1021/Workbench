import { ListeningPort, Resource } from "@/types/workbench";

export const EXPIRING_DAYS = 7;

function startOfDay(date: Date): number {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

/**
 * 到期提醒：已过期或未来 withinDays 天内到期。
 * 纯函数，同时服务于今日顶部提醒与资源视图分组。
 */
export function getExpiringResources(
  resources: Resource[],
  withinDays = EXPIRING_DAYS,
  now: Date = new Date()
): Resource[] {
  const today = startOfDay(now);
  const limit = today + withinDays * 86400000;

  return resources
    .filter((item) => Boolean(item.expires_at))
    .filter((item) => {
      const expires = startOfDay(new Date(`${item.expires_at!.slice(0, 10)}T00:00:00`));
      return Number.isFinite(expires) && expires <= limit;
    })
    .sort((a, b) => (a.expires_at || "").localeCompare(b.expires_at || ""));
}

/** 资源状态与到期日联动：已过期的资源视觉上强制显示为已过期 */
export function effectiveResourceStatus(item: Resource, now: Date = new Date()): Resource["status"] {
  if (item.expires_at) {
    const expires = Date.parse(`${item.expires_at.slice(0, 10)}T23:59:59`);
    if (Number.isFinite(expires) && expires < now.getTime()) return "expired";
  }
  return item.status;
}

export interface LocalService {
  port: number;
  pid: number;
  process: string;
  url: string;
  projectName?: string;
  cwd?: string;
}

/** 把端口雷达的结果转成本机服务分组 */
export function toLocalServices(ports: ListeningPort[]): LocalService[] {
  return ports.map((port) => ({
    port: port.port,
    pid: port.pid,
    process: port.process,
    url: port.url,
    projectName: port.projectName,
    cwd: port.cwd,
  }));
}
