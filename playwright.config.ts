import { defineConfig } from "@playwright/test";
export const env = {
  PGLITE_DIR: ".data/e2e", DATABASE_URL: "", SITE_URL: "http://localhost:3100", AUTH_SECRET: "e2e-only-secret-e2e-only-secret-123456",
  SEED_ADMIN_EMAIL: "admin@royale.test", SEED_ADMIN_PASSWORD: "e2e-admin-pass", SEED_STAFF_EMAIL: "staff@royale.test", SEED_STAFF_PASSWORD: "e2e-staff-pass", SEED_CUSTOMER_EMAIL: "customer@royale.test", SEED_CUSTOMER_PASSWORD: "e2e-customer-pass",
  JAZZCASH_MERCHANT_ID: "MC-E2E", JAZZCASH_PASSWORD: "e2e", JAZZCASH_INTEGRITY_SALT: "e2e-salt", JAZZCASH_MODE: "sandbox",
};
// Uses the Edge browser that comes with Windows. Run `npm run build` first.
export default defineConfig({
  // Less motion, so that many 3D pages can run at once. try.spec.ts runs with full motion.
  testDir: "tests/e2e", workers: 2, fullyParallel: false, timeout: 90_000, expect: { timeout: 10_000 }, reporter: "list",
  use: { baseURL: "http://localhost:3100", channel: "msedge", contextOptions: { reducedMotion: "reduce" }, launchOptions: { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }, screenshot: "only-on-failure" },
  webServer: { command: "node -e \"require('fs').rmSync('.data/e2e',{recursive:true,force:true})\" && npm run setup && npx tsx tests/e2e/reviews.ts && npx next start -p 3100", url: "http://localhost:3100", env, timeout: 90_000, reuseExistingServer: false },
});
