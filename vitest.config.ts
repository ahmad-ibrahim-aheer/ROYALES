import path from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": path.resolve("src") } },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 60_000, env: { PGLITE_DIR: "memory://", DATABASE_URL: "", AUTH_SECRET: "test-only-secret-test-only-secret-1234", JAZZCASH_MERCHANT_ID: "MC-TEST", JAZZCASH_PASSWORD: "test", JAZZCASH_INTEGRITY_SALT: "test-salt" } },
});
