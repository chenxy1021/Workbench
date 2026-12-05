import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  parseCargoScripts,
  parseMakeTargets,
  parsePackageScripts,
  readProjectScripts,
} from "@/lib/project-scripts";

const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workbench-scripts-"));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("parsePackageScripts", () => {
  it("按常用程度排序，并用对应包管理器拼命令", () => {
    const content = JSON.stringify({
      scripts: { lint: "eslint", dev: "next dev", build: "next build", test: "vitest" },
    });

    expect(parsePackageScripts(content, "pnpm")).toEqual([
      { name: "dev", command: "pnpm run 'dev'", source: "package.json" },
      { name: "build", command: "pnpm run 'build'", source: "package.json" },
      { name: "test", command: "pnpm run 'test'", source: "package.json" },
      { name: "lint", command: "pnpm run 'lint'", source: "package.json" },
    ]);

    expect(parsePackageScripts(content, "yarn")[0].command).toBe("yarn 'dev'");
    expect(parsePackageScripts(content, "bun")[0].command).toBe("bun run 'dev'");
  });

  it("丢弃不可信脚本名，命令统一单引号转义", () => {
    const content = JSON.stringify({
      scripts: {
        "dev; touch /tmp/pwn": "vite",
        "dev $(whoami)": "vite",
        dev: "next dev",
        "test:unit": "vitest",
      },
    });

    const scripts = parsePackageScripts(content, "npm");

    expect(scripts.map((item) => item.name)).toEqual(["dev", "test:unit"]);
    expect(scripts.map((item) => item.command)).toEqual([
      "npm run 'dev'",
      "npm run 'test:unit'",
    ]);
    expect(scripts.some((item) => item.command.includes(";"))).toBe(false);
  });

  it("损坏的 JSON / 缺失 scripts 时返回空数组", () => {
    expect(parsePackageScripts("{not json")).toEqual([]);
    expect(parsePackageScripts(JSON.stringify({ name: "x" }))).toEqual([]);
  });
});

describe("parseMakeTargets / parseCargoScripts", () => {
  it("解析 Makefile 目标并跳过 .PHONY、变量与命令缩进行", () => {
    const content = [
      "export FOO=1",
      ".PHONY: dev build",
      "dev: deps",
      "\tpnpm dev",
      "build:",
      "\tpnpm build",
      "",
    ].join("\n");

    expect(parseMakeTargets(content)).toEqual([
      { name: "dev", command: "make dev", source: "Makefile" },
      { name: "build", command: "make build", source: "Makefile" },
    ]);
  });

  it("Cargo.toml 提供固定的 cargo 子命令", () => {
    const scripts = parseCargoScripts();
    expect(scripts.map((item) => item.command)).toEqual([
      "cargo run",
      "cargo build",
      "cargo test",
      "cargo check",
    ]);
  });
});

describe("readProjectScripts", () => {
  it("合并 package.json / Cargo.toml / Makefile 的脚本", async () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, "pnpm-lock.yaml"), "");
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ scripts: { dev: "next dev", build: "next build" } })
    );
    fs.writeFileSync(path.join(dir, "Cargo.toml"), '[package]\nname = "demo"\n');
    fs.writeFileSync(path.join(dir, "Makefile"), "fmt:\n\tcargo fmt\n");

    const scripts = await readProjectScripts(dir);
    const names = scripts.map((item) => `${item.source}:${item.name}`);

    expect(names).toEqual(
      expect.arrayContaining([
        "package.json:dev",
        "package.json:build",
        "Cargo.toml:run",
        "Makefile:fmt",
      ])
    );
    expect(scripts.find((item) => item.name === "dev")?.command).toBe("pnpm run 'dev'");
  });

  it("路径不存在时抛出可展示的错误", async () => {
    await expect(readProjectScripts(path.join(tempDir(), "missing"))).rejects.toThrow(
      "项目路径不存在"
    );
  });
});
