import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // 每个测试文件独立进程，避免 better-sqlite3 的全局连接互相污染
    pool: "forks",
  },
});
