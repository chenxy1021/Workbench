import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function expandHomePath(input: string): string {
  if (input === "~") return os.homedir();
  if (input.startsWith("~/")) return path.join(os.homedir(), input.slice(2));
  return input;
}

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "out",
  "target",
  ".cache",
  "vendor",
]);

export interface RecentFile {
  /** 绝对路径 */
  path: string;
  /** 相对目录的文件名 */
  name: string;
  mtime: string;
}

export interface LatestFileOptions {
  /** 递归深度，默认 2（根目录 + 两层子目录） */
  maxDepth?: number;
  /** 最多检查多少个文件，防止超大目录拖慢接口 */
  maxFiles?: number;
  /** 只看这些扩展名（不含点），为空表示全部 */
  extensions?: string[];
}

/**
 * 查找目录内最近修改的文件。
 * 非 Git 项目（网文目录、素材库）用它降级展示「最近进展」。
 */
export async function findLatestFile(
  rawDir: string,
  options: LatestFileOptions = {}
): Promise<RecentFile | undefined> {
  const root = path.resolve(expandHomePath(rawDir));
  const maxDepth = options.maxDepth ?? 2;
  const maxFiles = options.maxFiles ?? 2000;
  const extensions = options.extensions?.map((ext) => ext.toLowerCase());

  const rootStat = await fs.promises.stat(root).catch(() => null);
  if (!rootStat || !rootStat.isDirectory()) return undefined;

  let latest: RecentFile | undefined;
  let checked = 0;
  const queue: Array<{ dir: string; depth: number }> = [{ dir: root, depth: 0 }];

  while (queue.length > 0 && checked < maxFiles) {
    const current = queue.shift();
    if (!current) break;

    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (checked >= maxFiles) break;
      if (entry.name.startsWith(".") && entry.name !== ".env.example") continue;

      const full = path.join(current.dir, entry.name);
      if (entry.isDirectory()) {
        if (current.depth < maxDepth && !SKIP_DIRS.has(entry.name)) {
          queue.push({ dir: full, depth: current.depth + 1 });
        }
        continue;
      }
      if (!entry.isFile()) continue;
      if (extensions && !extensions.includes(path.extname(entry.name).slice(1).toLowerCase())) {
        continue;
      }

      checked += 1;
      try {
        const stat = await fs.promises.stat(full);
        const mtime = stat.mtime.toISOString();
        if (!latest || mtime > latest.mtime) {
          latest = { path: full, name: path.relative(root, full), mtime };
        }
      } catch {
        // 权限不足或文件刚被删除，跳过
      }
    }
  }

  return latest;
}
