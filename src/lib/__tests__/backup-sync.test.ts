import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 与 db.test.ts 一致：db.ts 顶层 import 了 next/server
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      body,
      status: init?.status ?? 200,
    }),
  },
}));

let tempDir: string;
let repo: string;
let remote: string;

function git(dir: string, ...args: string[]) {
  return execFileSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
  }).trim();
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "workbench-sync-"));
  process.env.WORKBENCH_DB_PATH = path.join(tempDir, "workbench.sqlite");
  vi.resetModules();

  remote = path.join(tempDir, "remote.git");
  repo = path.join(tempDir, "repo");
  execFileSync("git", ["init", "--bare", "--initial-branch=main", remote], {
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
  });
  fs.mkdirSync(repo);
  git(repo, "init", "-b", "main");
  git(repo, "config", "user.name", "Workbench Test");
  git(repo, "config", "user.email", "test@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  fs.writeFileSync(path.join(repo, "README.md"), "backup repo\n");
  git(repo, "add", "README.md");
  git(repo, "commit", "-m", "init");
  git(repo, "remote", "add", "origin", remote);
  git(repo, "push", "-u", "origin", "main");
});

afterEach(async () => {
  const { closeDb } = await import("@/lib/db");
  closeDb();
  delete process.env.WORKBENCH_DB_PATH;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("syncBackupToGit", () => {
  it("首次同步写入备份文件、提交并推送", async () => {
    const { syncBackupToGit } = await import("@/lib/backup-sync");
    const result = await syncBackupToGit(repo);

    expect(result.changed).toBe(true);
    expect(result.commit).toMatch(/^[0-9a-f]+$/);
    expect(result.pushed).toBe(true);
    expect(fs.existsSync(path.join(repo, "workbench-backup.json"))).toBe(true);

    const payload = JSON.parse(fs.readFileSync(result.file, "utf8"));
    expect(payload.version).toBe(1);
    expect(payload.data).toHaveProperty("tasks");

    // 远端确实收到了提交
    const remoteHead = execFileSync("git", ["--git-dir", remote, "rev-parse", "main"], {
      encoding: "utf8",
    }).trim();
    expect(remoteHead).toBe(git(repo, "rev-parse", "HEAD"));
  });

  it("数据没有变化时不产生新的提交（exportedAt 不参与比较）", async () => {
    const { syncBackupToGit } = await import("@/lib/backup-sync");
    const first = await syncBackupToGit(repo);
    const headAfterFirst = git(repo, "rev-parse", "HEAD");

    const second = await syncBackupToGit(repo);

    expect(second.changed).toBe(false);
    expect(git(repo, "rev-parse", "HEAD")).toBe(headAfterFirst);
    expect(second.commit).toBe(first.commit);
    expect(second.pushed).toBe(true);
  });

  it("备份文件被 .gitignore 忽略时给出明确提示", async () => {
    const { syncBackupToGit } = await import("@/lib/backup-sync");
    fs.writeFileSync(path.join(repo, ".gitignore"), "*.json\n");
    git(repo, "add", ".gitignore");
    git(repo, "commit", "-m", "ignore json");

    await expect(syncBackupToGit(repo)).rejects.toThrow(/gitignore/);
  });

  it("路径不存在或不是 Git 仓库时给出明确错误", async () => {
    const { syncBackupToGit } = await import("@/lib/backup-sync");

    await expect(syncBackupToGit(path.join(tempDir, "missing"))).rejects.toThrow("路径不存在");

    const plain = path.join(tempDir, "plain");
    fs.mkdirSync(plain);
    await expect(syncBackupToGit(plain)).rejects.toThrow("不是 Git 仓库");
  });
});
