import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expandHomePath } from "./git";
import { ProjectScript } from "@/types/workbench";

const execFileAsync = promisify(execFile);
const MAX_SCRIPTS = 8;
const PREFERRED = ["dev", "start", "build", "test", "lint", "check", "format"];

type PackageManager = "pnpm" | "yarn" | "bun" | "npm";

function detectPackageManager(dir: string): PackageManager {
  if (fs.existsSync(path.join(dir, "pnpm-lock.yaml"))) return "pnpm";
  if (fs.existsSync(path.join(dir, "yarn.lock"))) return "yarn";
  if (fs.existsSync(path.join(dir, "bun.lockb")) || fs.existsSync(path.join(dir, "bun.lock"))) {
    return "bun";
  }
  return "npm";
}

/** POSIX 单引号转义：路径里出现 $、反引号、空格都不会被 shell 解释 */
function shellQuote(text: string): string {
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

/**
 * package.json 的 scripts 键名不受 npm 校验，恶意仓库可以写入
 * `"dev; touch /tmp/pwn"`。解析时只保留常规脚本名字符，生成命令时再做一层
 * shellQuote，双重保证不会把键名当成 shell 语法执行。
 */
const SCRIPT_NAME_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,63}$/;

function packageManagerCommand(pm: PackageManager, script: string): string {
  const safe = shellQuote(script);
  if (pm === "yarn") return `yarn ${safe}`;
  if (pm === "bun") return `bun run ${safe}`;
  return `${pm} run ${safe}`;
}

/** 解析 package.json 的 scripts，并按常用程度排序、截断 */
export function parsePackageScripts(
  content: string,
  pm: PackageManager = "npm"
): ProjectScript[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }
  if (typeof parsed !== "object" || parsed === null) return [];

  const scripts = (parsed as { scripts?: unknown }).scripts;
  if (typeof scripts !== "object" || scripts === null) return [];

  const names = Object.keys(scripts).filter(
    (name) =>
      SCRIPT_NAME_PATTERN.test(name) &&
      typeof (scripts as Record<string, unknown>)[name] === "string"
  );
  const rank = (name: string) => {
    const index = PREFERRED.indexOf(name);
    return index === -1 ? PREFERRED.length : index;
  };

  return names
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .slice(0, MAX_SCRIPTS)
    .map((name) => ({
      name,
      command: packageManagerCommand(pm, name),
      source: "package.json" as const,
    }));
}

/** 解析 Cargo.toml：只要文件存在就提供固定的 cargo 子命令 */
export function parseCargoScripts(): ProjectScript[] {
  return [
    { name: "run", command: "cargo run", source: "Cargo.toml" },
    { name: "build", command: "cargo build", source: "Cargo.toml" },
    { name: "test", command: "cargo test", source: "Cargo.toml" },
    { name: "check", command: "cargo check", source: "Cargo.toml" },
  ];
}

/** 解析 Makefile 目标（跳过 .PHONY 等特殊目标与变量行） */
export function parseMakeTargets(content: string): ProjectScript[] {
  const seen = new Set<string>();
  const targets: ProjectScript[] = [];

  for (const line of content.split("\n")) {
    if (!line || line.startsWith("\t") || line.startsWith("#")) continue;
    const match = /^([A-Za-z0-9_.-]+)\s*:/.exec(line);
    if (!match) continue;
    const name = match[1];
    if (name.startsWith(".") || seen.has(name)) continue;
    seen.add(name);
    targets.push({ name, command: `make ${name}`, source: "Makefile" });
  }

  return targets.slice(0, MAX_SCRIPTS);
}

async function readIfExists(file: string, limit = 512 * 1024): Promise<string | null> {
  try {
    const stat = await fs.promises.stat(file);
    if (!stat.isFile() || stat.size > limit) return null;
    return await fs.promises.readFile(file, "utf8");
  } catch {
    return null;
  }
}

/** 读取工程内可一键执行的脚本（package.json / Makefile / Cargo.toml） */
export async function readProjectScripts(rawPath: string): Promise<ProjectScript[]> {
  const dir = expandHomePath(rawPath);
  const stat = await fs.promises.stat(dir).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`项目路径不存在：${dir}`);
  }

  const scripts: ProjectScript[] = [];

  const packageJson = await readIfExists(path.join(dir, "package.json"));
  if (packageJson) {
    scripts.push(...parsePackageScripts(packageJson, detectPackageManager(dir)));
  }

  if (await readIfExists(path.join(dir, "Cargo.toml"))) {
    scripts.push(...parseCargoScripts());
  }

  const makefile =
    (await readIfExists(path.join(dir, "Makefile"))) ??
    (await readIfExists(path.join(dir, "makefile")));
  if (makefile) {
    scripts.push(...parseMakeTargets(makefile));
  }

  return scripts.slice(0, MAX_SCRIPTS);
}

/**
 * AppleScript 字符串转义：除了反斜杠与双引号，还要去掉换行等控制字符，
 * 否则多行路径会直接破坏 AppleScript 语法。
 */
function escapeAppleScript(text: string): string {
  return text
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

/**
 * 在 macOS Terminal 中执行工程脚本。
 * 脚本名必须来自 readProjectScripts 的结果，不接受任意命令，避免变成通用命令执行入口。
 */
export async function runProjectScript(rawPath: string, scriptName: string): Promise<string> {
  if (os.platform() !== "darwin") {
    throw new Error("一键启动脚本目前仅支持 macOS");
  }

  const dir = path.resolve(expandHomePath(rawPath));
  const scripts = await readProjectScripts(dir);
  const script = scripts.find((item) => item.name === scriptName);
  if (!script) {
    throw new Error(`未找到可执行脚本：${scriptName}`);
  }

  const command = `cd ${shellQuote(dir)} && ${script.command}`;
  await execFileAsync(
    "osascript",
    [
      "-e",
      `tell application "Terminal" to do script "${escapeAppleScript(command)}"`,
      "-e",
      'tell application "Terminal" to activate',
    ],
    { timeout: 8000, windowsHide: true }
  );

  return script.command;
}
