import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@core": path.resolve(__dirname, "../web/src/core"),
      "@": path.resolve(__dirname, "src"),
      zod: path.resolve(__dirname, "node_modules/zod"),
    },
  },
  test: { include: ["src/**/*.test.ts"] },
});
