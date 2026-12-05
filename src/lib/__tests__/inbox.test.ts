import { describe, expect, it } from "vitest";
import { detectInboxKind } from "@/lib/inbox";

describe("detectInboxKind", () => {
  it("整段链接识别为 link", () => {
    expect(detectInboxKind("https://example.com/a?b=1")).toBe("link");
    expect(detectInboxKind("  http://localhost:3000/docs  ")).toBe("link");
  });

  it("代码块、常见语法与命令识别为 code", () => {
    expect(detectInboxKind("```ts\nconst a = 1;\n```")).toBe("code");
    expect(detectInboxKind("const answer = 42;")).toBe("code");
    expect(detectInboxKind("def main():\n    print('hi')")).toBe("code");
    expect(detectInboxKind("pnpm add zod")).toBe("code");
  });

  it("普通文字退回 text", () => {
    expect(detectInboxKind("明天记得给设计稿提反馈")).toBe("text");
    expect(detectInboxKind("")).toBe("text");
  });

  it("链接夹在文字里不会被误判为 link", () => {
    expect(detectInboxKind("参考 https://example.com 的做法")).toBe("text");
  });
});
