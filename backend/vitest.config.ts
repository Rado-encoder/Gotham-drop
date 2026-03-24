import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    clearMocks: true,
    mockReset: true,
    restoreMocks: true,
    include: ["test/**/*.test.ts"]
  }
});
