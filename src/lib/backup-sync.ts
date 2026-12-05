import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { collectExportData } from "./backup";
import { expandHomePath } from "./git";
import { BackupSyncResult } from "@/types/workbench";

const execFileAsync = promisify(execFile);

const BACKUP_FILE = "workbench-backup.json";
const MAX_BUFFER = 4 * 1024 * 1024;
/** 本地 add / commit 很快；push 走网络，单独放宽到 60 秒 */
const LOCAL_TIMEOUT_MS = 15_000;
const PUSH_TIMEOUT_MS = 60_000;

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function git(dir: string, args: string[], timeout = LOCAL_TIMEOUT_MS): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", dir, ...args], {
    timeout,
    maxBuffer: MAX_BUFFER,
    windowsHide: true,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0",
      GIT_OPTIONAL_LOCKS: "0",
      LC_ALL: "C",
    },
  });
  return String(stdout).trim();
}

/**
 * 把当前数据导出为 JSON，写入指定的本地 Git 仓库，提交并推送。
 * 只 add / commit 这一个备份文件，不会带上仓库里其它未提交改动。
 */
export async function syncBackupToGit(rawRepoPath: string): Promise<BackupSyncResult> {
  const repo = path.resolve(expandHomePath(rawRepoPath));
  const stat = await fs.promises.stat(repo).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`备份仓库路径不存在：${repo}`);
  }

  try {
    await git(repo, ["rev-parse", "--show-toplevel"]);
  } catch {
    throw new Error("目标目录不是 Git 仓库，请先 git init 并配置远端");
  }

  const file = path.join(repo, BACKUP_FILE);
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: collectExportData(),
  };

  // 只比较业务数据本身：exportedAt 每次都会变，不应该产生空提交
  const existing = await fs.promises.readFile(file, "utf8").catch(() => null);
  let changed = true;
  if (existing) {
    try {
      changed =
        JSON.stringify((JSON.parse(existing) as { data?: unknown }).data) !==
        JSON.stringify(payload.data);
    } catch {
      changed = true;
    }
  }

  if (changed) {
    await fs.promises.writeFile(file, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    try {
      await git(repo, ["add", "--", BACKUP_FILE], LOCAL_TIMEOUT_MS);
    } catch (error) {
      if (/ignored/i.test(messageOf(error))) {
        throw new Error(`备份文件被 .gitignore 忽略：${file}，请调整仓库的 .gitignore 规则`);
      }
      throw error;
    }

    const staged = await git(
      repo,
      ["diff", "--cached", "--name-only", "--", BACKUP_FILE],
      LOCAL_TIMEOUT_MS
    ).catch(() => "");
    if (!staged) {
      throw new Error(`备份文件没有进入暂存区（可能被 .gitignore 忽略）：${file}`);
    }

    const stamp = new Date().toISOString().replace("T", " ").slice(0, 19);
    await git(
      repo,
      ["commit", "-m", `chore: sync workbench backup ${stamp}`, "--", BACKUP_FILE],
      LOCAL_TIMEOUT_MS
    );
  }

  const commit = await git(repo, ["rev-parse", "--short", "HEAD"]).catch(() => undefined);

  let pushed = false;
  const remotes = await git(repo, ["remote"]).catch(() => "");
  if (remotes) {
    try {
      await git(repo, ["push"], PUSH_TIMEOUT_MS);
      pushed = true;
    } catch (error) {
      throw new Error(
        `已提交 ${commit ?? ""}${changed ? "" : "（无数据变化）"}，但推送失败：${messageOf(error)}`
      );
    }
  }

  return { file, changed, commit, pushed };
}
