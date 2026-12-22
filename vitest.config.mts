import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const alias = { "@": at("./src"), "server-only": at("./tests/stubs/empty.ts"), "next/cache": at("./tests/stubs/next-cache.ts") };
const project = (name: string, extra = {}) => ({ resolve: { alias }, test: { name, environment: "node" as const, include: [`tests/${name}/**/*.test.ts`], ...extra } });

export default defineConfig({
  test: { projects: [project("unit"), project("rules", { fileParallelism: false, testTimeout: 20_000 }), project("http", { fileParallelism: false, testTimeout: 30_000 }), project("integration", { fileParallelism: false, testTimeout: 40_000, hookTimeout: 40_000, setupFiles: [at("./tests/integration/setup.ts")] })] },
});
