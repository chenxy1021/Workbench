import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { expandHomePath, inspectGitRepo } from "@/lib/git";

function gitAvailable(): boolean {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const hasGit = gitAvailable();

const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workbench-git-"));
  tempDirs.push(dir);
  return dir;
}

function run(dir: string, ...args: string[]): string {
  return String(
    execFileSync("git", ["-C", dir, ...args], {
      stdio: ["ignore", "pipe", "ignore"],
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Workbench Test",
        GIT_AUTHOR_EMAIL: "test@example.com",
        GIT_COMMITTER_NAME: "Workbench Test",
        GIT_COMMITTER_EMAIL: "test@example.com",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_TERMINAL_PROMPT: "0",
      },
    })
  ).trim();
}

afterAll(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("expandHomePath", () => {
  it("把 ~ 与 ~/xxx 展开为用户主目录", () => {
    expect(expandHomePath("~")).toBe(os.homedir());
    expect(expandHomePath("~/projects/demo")).toBe(path.join(os.homedir(), "projects/demo"));
  });

  it("普通绝对路径原样返回", () => {
    expect(expandHomePath("/tmp/workspace")).toBe("/tmp/workspace");
  });
});

describe.skipIf(!hasGit)("inspectGitRepo", () => {
  it("目录不存在时返回 missing，而不是抛异常", async () => {
    await expect(
      inspectGitRepo(path.join(tempDir(), "not-created"))
    ).resolves.toEqual({ isRepo: false, reason: "missing" });
  });

  it("目标是文件而非目录时返回 not-directory", async () => {
    const file = path.join(tempDir(), "plain.txt");
    fs.writeFileSync(file, "hello");

    await expect(inspectGitRepo(file)).resolves.toEqual({
      isRepo: false,
      reason: "not-directory",
    });
  });

  it("非 Git 目录返回 not-repo", async () => {
    const result = await inspectGitRepo(tempDir());

    expect(result.isRepo).toBe(false);
    expect(result.reason).toBe("not-repo");
  });

  it("干净的仓库返回分支名且 dirtyCount 为 0", async () => {
    const dir = tempDir();
    run(dir, "init", "-q");
    fs.writeFileSync(path.join(dir, "README.md"), "hello");
    run(dir, "add", ".");
    run(dir, "commit", "-q", "-m", "init");

    const status = await inspectGitRepo(dir);

    expect(status.isRepo).toBe(true);
    expect(status.branch).toBeTruthy();
    expect(status.dirtyCount).toBe(0);
    expect(status.detached).toBeFalsy();
  });

  it("有未跟踪文件时计入 dirtyCount", async () => {
    const dir = tempDir();
    run(dir, "init", "-q");
    fs.writeFileSync(path.join(dir, "README.md"), "hello");
    run(dir, "add", ".");
    run(dir, "commit", "-q", "-m", "init");
    fs.writeFileSync(path.join(dir, "draft.md"), "wip");

    const status = await inspectGitRepo(dir);

    expect(status.isRepo).toBe(true);
    expect(status.dirtyCount).toBe(1);
  });

  it("分离 HEAD 时标记 detached 并给出短 commit", async () => {
    const dir = tempDir();
    run(dir, "init", "-q");
    fs.writeFileSync(path.join(dir, "README.md"), "hello");
    run(dir, "add", ".");
    run(dir, "commit", "-q", "-m", "init");
    const oid = run(dir, "rev-parse", "HEAD");
    run(dir, "checkout", "-q", "--detach");

    const status = await inspectGitRepo(dir);

    expect(status.isRepo).toBe(true);
    expect(status.detached).toBe(true);
    expect(status.branch).toBe("HEAD");
    expect(status.head).toBe(oid.slice(0, 7));
  });
});
