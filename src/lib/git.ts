import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GitRepoStatus } from "@/types/workbench";

const execFileAsync = promisify(execFile);

/** 单条 git 命令的超时时间，避免网络盘或超大仓库拖垮页面 */
const GIT_TIMEOUT_MS = 4000;
const GIT_MAX_BUFFER = 1024 * 1024;

/** 把用户填写的 `~` / `~/xxx` 展开为绝对路径 */
export function expandHomePath(input: string): string {
  if (input === "~") return os.homedir();
  if (input.startsWith("~/")) return path.join(os.homedir(), input.slice(2));
  return input;
}

function isTimeoutError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { killed?: boolean }).killed === true
  );
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "未知错误";
}

/** 取子进程 stderr 的第一行原文，用于把 git 的真实原因透给用户 */
function firstStderrLine(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const stderr = (error as { stderr?: unknown }).stderr;
  if (typeof stderr !== "string") return undefined;
  const line = stderr
    .split("\n")
    .map((item) => item.trim())
    .find((item) => item.length > 0);
  return line || undefined;
}

/** execFile 因非零退出码失败时，error.code 是数字退出码 */
function exitCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "number" ? code : undefined;
}

/**
 * 在指定目录执行 git 子命令。
 * 使用 execFile 而非 shell 拼接，路径中的空格与特殊字符不会被解释。
 */
async function runGit(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, ...args], {
    timeout: GIT_TIMEOUT_MS,
    maxBuffer: GIT_MAX_BUFFER,
    windowsHide: true,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: "0",
      GIT_TERMINAL_PROMPT: "0",
      // 固定 C locale，让 stderr 文案可稳定判定（避免各语言环境下的本地化文案）
      LC_ALL: "C",
    },
  });
  return String(stdout).trim();
}

/**
 * 读取本地目录的 Git 状态。
 * 目录不存在、不是 Git 仓库或 git 命令不可用时均返回结构化降级结果，不抛异常。
 */
export async function inspectGitRepo(rawPath: string): Promise<GitRepoStatus> {
  const targetPath = expandHomePath(rawPath);

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(targetPath);
  } catch (error) {
    // 只有 ENOENT 才算真的不存在；权限、符号链接环等应透出原因
    if (errorCode(error) === "ENOENT") {
      return { isRepo: false, reason: "missing" };
    }
    return { isRepo: false, reason: "error", error: errorMessage(error) };
  }
  if (!stat.isDirectory()) {
    return { isRepo: false, reason: "not-directory" };
  }

  let topLevel: string;
  try {
    topLevel = await runGit(targetPath, ["rev-parse", "--show-toplevel"]);
  } catch (error) {
    if (isTimeoutError(error)) return { isRepo: false, reason: "timeout" };
    if (errorCode(error) === "ENOENT") {
      return { isRepo: false, reason: "error", error: "未找到 git 命令" };
    }
    // exit 128 + 「not a git repository」才是真的非仓库；
    // dubious ownership、权限不足等属于环境问题，保留 git 原文
    const detail = firstStderrLine(error);
    if (
      exitCode(error) === 128 &&
      detail &&
      /not a git repository|不是 *git *仓库/i.test(detail)
    ) {
      return { isRepo: false, reason: "not-repo" };
    }
    return { isRepo: false, reason: "error", error: detail || errorMessage(error) };
  }

  if (!topLevel) return { isRepo: false, reason: "not-repo" };

  const status: GitRepoStatus = { isRepo: true };

  try {
    const porcelain = await runGit(topLevel, [
      "status",
      "--porcelain=v2",
      "--branch",
      "--untracked-files=normal",
    ]);

    let dirtyCount = 0;
    let commitOid = "";
    for (const line of porcelain.split("\n")) {
      if (!line) continue;

      if (line.startsWith("#")) {
        if (line.startsWith("# branch.head ")) {
          const branchHead = line.slice("# branch.head ".length).trim();
          if (branchHead === "(detached)") {
            status.detached = true;
            status.branch = "HEAD";
          } else if (branchHead) {
            status.branch = branchHead;
          }
        } else if (line.startsWith("# branch.oid ")) {
          const oid = line.slice("# branch.oid ".length).trim();
          if (oid && oid !== "(initial)") commitOid = oid;
        } else if (line.startsWith("# branch.ab ")) {
          const match = /\+(\d+)\s+-(\d+)/.exec(line);
          if (match) {
            status.ahead = Number(match[1]);
            status.behind = Number(match[2]);
          }
        }
        continue;
      }

      // 其余每一行都是一条未提交变更（修改 / 暂存 / 冲突 / 未跟踪）。
      // --untracked-files=normal 下整个未跟踪目录只算 1 条，不是按目录内文件数。
      dirtyCount += 1;
    }
    status.dirtyCount = dirtyCount;
    if (status.detached && commitOid) status.head = commitOid.slice(0, 7);
  } catch (error) {
    status.error = isTimeoutError(error) ? "读取 Git 状态超时" : errorMessage(error);
  }

  return status;
}
