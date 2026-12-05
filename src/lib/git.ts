import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GitRepoStatus, Project, ProjectProgress, Task } from "@/types/workbench";
import { findLatestFile } from "./recent-files";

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
async function runGit(
  cwd: string,
  args: string[],
  limits: { timeout?: number; maxBuffer?: number } = {}
): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, ...args], {
    timeout: limits.timeout ?? GIT_TIMEOUT_MS,
    maxBuffer: limits.maxBuffer ?? GIT_MAX_BUFFER,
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

/**
 * 项目最近进展：
 * 1) Git 仓库：最近 commit 时间 / 摘要 + 脏改动数；
 * 2) 非 Git 目录（网文、素材）：目录内最近修改文件；
 * 3) 目录不存在：回退到关联任务或项目 updated_at。
 */
export async function readProjectProgress(
  project: Project,
  tasks: Task[] = []
): Promise<ProjectProgress> {
  const targetPath = expandHomePath(project.path);
  const stat = await fs.promises.stat(targetPath).catch(() => null);

  if (stat?.isDirectory()) {
    const status = await inspectGitRepo(targetPath);
    if (status.isRepo) {
      let summary = "";
      let at: string | undefined;
      try {
        const raw = await runGit(targetPath, ["log", "-1", "--format=%cI%x00%s"]);
        const [committedAt, message] = raw.split("\0");
        at = committedAt || undefined;
        summary = message || "";
      } catch {
        summary = "";
      }
      return {
        projectId: project.id,
        source: "git",
        at,
        summary: summary || status.error || "已初始化仓库，尚无提交",
        dirtyCount: status.dirtyCount,
      };
    }

    const latest = await findLatestFile(targetPath, { maxDepth: 2 });
    if (latest) {
      return {
        projectId: project.id,
        source: "directory",
        at: latest.mtime,
        summary: `最近修改：${latest.name}`,
      };
    }
    return { projectId: project.id, source: "none", summary: "目录为空或不可读" };
  }

  const projectTasks = tasks
    .filter((task) => task.project_id === project.id)
    .sort((a, b) => (b.completed_at || b.updated_at).localeCompare(a.completed_at || a.updated_at));
  const latestTask = projectTasks.find((task) => task.completed_at) ?? projectTasks[0];
  if (latestTask) {
    return {
      projectId: project.id,
      source: "task",
      at: latestTask.completed_at || latestTask.updated_at,
      summary: latestTask.completed_at ? `最近完成：${latestTask.title}` : `最近任务：${latestTask.title}`,
    };
  }

  return {
    projectId: project.id,
    source: "none",
    at: project.updated_at || project.created_at,
    summary: "暂无进展记录",
  };
}

export interface GitContextSections {
  branch: string;
  recentCommits: string;
  tree: string;
  diff: string;
}

const CONTEXT_SECTION_LIMIT = 20000;

function clampSection(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= CONTEXT_SECTION_LIMIT) return trimmed;
  return `${trimmed.slice(0, CONTEXT_SECTION_LIMIT)}\n…（内容过长，已截断）`;
}

/** 把 git ls-files 的完整路径汇总成顶层目录结构，避免把上千个文件塞进提示词 */
function summarizeTree(files: string): string {
  const tops = new Map<string, number>();
  for (const file of files.split("\n")) {
    if (!file) continue;
    const slash = file.indexOf("/");
    const top = slash === -1 ? file : `${file.slice(0, slash)}/`;
    tops.set(top, (tops.get(top) ?? 0) + 1);
  }
  return [...tops.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "zh"))
    .slice(0, 80)
    .map(([name, count]) => (count > 1 ? `${name} (${count} 个文件)` : name))
    .join("\n");
}

/**
 * 收集给 AI 用的工程上下文：分支、最近提交、顶层目录结构、暂存 / 未提交 diff。
 * 全部走 execFile，路径只作为参数，不经过 shell；输出有大小与超时上限。
 */
export async function collectGitContext(rawPath: string): Promise<GitContextSections | null> {
  const targetPath = expandHomePath(rawPath);
  const limits = { timeout: 8000, maxBuffer: GIT_MAX_BUFFER };

  let topLevel: string;
  try {
    topLevel = await runGit(targetPath, ["rev-parse", "--show-toplevel"], limits);
  } catch {
    return null;
  }
  if (!topLevel) return null;

  const branch = await runGit(topLevel, ["rev-parse", "--abbrev-ref", "HEAD"], limits).catch(
    () => ""
  );
  const recentCommits = await runGit(
    topLevel,
    ["log", "-5", "--pretty=format:%h %s (%ad)", "--date=short"],
    limits
  ).catch(() => "");
  const files = await runGit(topLevel, ["ls-files"], limits).catch(() => "");

  let diff = await runGit(topLevel, ["diff", "--staged"], limits).catch(() => "");
  if (!diff.trim()) {
    diff = await runGit(topLevel, ["diff"], limits).catch(() => "");
  }

  return {
    branch: branch.trim(),
    recentCommits: clampSection(recentCommits),
    tree: clampSection(summarizeTree(files)),
    diff: clampSection(diff),
  };
}
