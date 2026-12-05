import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import { expandHomePath } from "./git";
import { AgentCliStatus } from "@/types/workbench";

const execFileAsync = promisify(execFile);

const PROBE_TIMEOUT_MS = 2500;

interface AgentCandidate {
  id: string;
  name: string;
  command: string;
  /** 常见登录态 / 配置文件；命中任一即视为已配置 */
  configCandidates: string[];
}

/** 目前主流的本地 Agent CLI；命令名固定，不接收用户输入 */
const CANDIDATES: AgentCandidate[] = [
  {
    id: "claude",
    name: "Claude Code",
    command: "claude",
    configCandidates: ["~/.claude.json", "~/.claude"],
  },
  {
    id: "codex",
    name: "OpenAI Codex CLI",
    command: "codex",
    configCandidates: ["~/.codex/auth.json", "~/.codex/config.toml"],
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    command: "gemini",
    configCandidates: ["~/.gemini/oauth_creds.json", "~/.gemini/settings.json"],
  },
  {
    id: "cursor-agent",
    name: "Cursor Agent",
    command: "cursor-agent",
    configCandidates: ["~/.cursor"],
  },
  {
    id: "aider",
    name: "Aider",
    command: "aider",
    configCandidates: ["~/.aider.conf.yml", "~/.aider"],
  },
  {
    id: "ollama",
    name: "Ollama",
    command: "ollama",
    configCandidates: ["~/.ollama"],
  },
];

/** 便于单测替换的探测接口 */
export interface AgentProbe {
  locate(command: string): Promise<string | null>;
  version(command: string): Promise<string | null>;
  hasConfig(paths: string[]): boolean;
}

function firstLine(output: string): string | undefined {
  const line = output
    .split("\n")
    .map((item) => item.trim())
    .find((item) => item.length > 0);
  return line ? line.slice(0, 120) : undefined;
}

export const systemAgentProbe: AgentProbe = {
  async locate(command) {
    try {
      const { stdout } = await execFileAsync("which", [command], {
        timeout: PROBE_TIMEOUT_MS,
        windowsHide: true,
      });
      return firstLine(String(stdout)) ?? null;
    } catch {
      return null;
    }
  },

  async version(command) {
    try {
      const { stdout, stderr } = await execFileAsync(command, ["--version"], {
        timeout: PROBE_TIMEOUT_MS,
        maxBuffer: 256 * 1024,
        windowsHide: true,
        env: { ...process.env, CI: "1", NO_COLOR: "1" },
      });
      return firstLine(String(stdout || stderr)) ?? null;
    } catch {
      return null;
    }
  },

  hasConfig(paths) {
    return paths.some((item) => fs.existsSync(expandHomePath(item)));
  },
};

/**
 * 扫描本机 Agent CLI：
 * - installed：`which` 能找到二进制；
 * - active：`--version` 能在超时内正常返回（说明可执行、未损坏）；
 * - configured：检测到登录态 / 配置文件。
 */
export async function scanAgentClis(probe: AgentProbe = systemAgentProbe): Promise<AgentCliStatus[]> {
  return Promise.all(
    CANDIDATES.map(async (candidate) => {
      const path = await probe.locate(candidate.command);
      if (!path) {
        return {
          id: candidate.id,
          name: candidate.name,
          command: candidate.command,
          installed: false,
          active: false,
          configured: false,
        } satisfies AgentCliStatus;
      }

      const version = await probe.version(candidate.command);
      const configPath = candidate.configCandidates.find((item) =>
        probe.hasConfig([item])
      );

      return {
        id: candidate.id,
        name: candidate.name,
        command: candidate.command,
        installed: true,
        active: version !== null,
        configured: Boolean(configPath),
        version: version ?? undefined,
        path,
        configPath: configPath ? expandHomePath(configPath) : undefined,
        error: version === null ? "无法执行 --version，可能未完成安装" : undefined,
      } satisfies AgentCliStatus;
    })
  );
}
