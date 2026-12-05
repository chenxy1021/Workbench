import { describe, expect, it } from "vitest";
import { AgentProbe, scanAgentClis } from "@/lib/agent-cli";

function fakeProbe(overrides: Partial<AgentProbe>): AgentProbe {
  return {
    locate: async () => null,
    version: async () => null,
    hasConfig: () => false,
    ...overrides,
  };
}

describe("scanAgentClis", () => {
  it("区分未安装 / 已安装但不可用 / 已激活", async () => {
    const probe = fakeProbe({
      locate: async (command) => {
        if (command === "claude") return "/usr/local/bin/claude";
        if (command === "gemini") return "/usr/local/bin/gemini";
        return null;
      },
      version: async (command) => (command === "claude" ? "2.1.0 (Claude Code)" : null),
      hasConfig: (paths) => paths.includes("~/.claude.json"),
    });

    const result = await scanAgentClis(probe);
    const byId = new Map(result.map((item) => [item.id, item]));

    expect(byId.get("claude")).toMatchObject({
      installed: true,
      active: true,
      configured: true,
      version: "2.1.0 (Claude Code)",
      path: "/usr/local/bin/claude",
    });
    expect(byId.get("gemini")).toMatchObject({
      installed: true,
      active: false,
      configured: false,
      error: expect.stringContaining("--version"),
    });
    expect(byId.get("codex")).toMatchObject({
      installed: false,
      active: false,
      configured: false,
    });
  });

  it("覆盖全部候选 CLI，并保持稳定顺序", async () => {
    const result = await scanAgentClis(fakeProbe({}));

    expect(result.map((item) => item.id)).toEqual([
      "claude",
      "codex",
      "gemini",
      "cursor-agent",
      "aider",
      "ollama",
    ]);
    expect(result.every((item) => item.installed === false)).toBe(true);
  });
});
