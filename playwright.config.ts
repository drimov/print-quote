import { existsSync } from "node:fs"

import { defineConfig, devices } from "@playwright/test"

// The e2e tests write to the test database (TEST_DATABASE_URL), never to the
// development one.
if (existsSync(".env.local")) process.loadEnvFile(".env.local")
const testDatabaseUrl = process.env.TEST_DATABASE_URL
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required")
// The emails leave through Mailpit (compose.yml), read back by its API: an
// empty RESEND_API_KEY keeps a key of .env.local from sending real emails, and
// EMAIL_ENABLED keeps its switch from turning them off.
const testEnv = {
  DATABASE_URL: testDatabaseUrl,
  EMAIL_ENABLED: "true",
  SMTP_URL: "smtp://localhost:1025",
  RESEND_API_KEY: ""
}

const baseURL = "http://localhost:3000"
const prodURL = "http://localhost:4173"
// A second dev server without any email configured (issue #216).
const withoutEmailURL = "http://localhost:3100"

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    {
      // Specs that check an empty table, run before the others: a quote
      // created in parallel adds a client (e2e/quotes-one-off-part.spec.ts).
      name: "empty-tables",
      testMatch: "**/clients.spec.ts",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "chromium",
      testIgnore: [
        "**/production.spec.ts",
        "**/quotes-mark-sent.spec.ts",
        "**/clients.spec.ts",
        "**/dashboard.spec.ts",
        "**/dashboard-workshop.spec.ts",
        // Every route at 8 widths: the CI skips it when no screen changed
        // (.github/workflows/ci.yml); locally it always runs.
        ...(process.env.E2E_SKIP_RESPONSIVE === "true"
          ? ["**/responsive.spec.ts"]
          : [])
      ],
      dependencies: ["empty-tables"],
      use: { ...devices["Desktop Chrome"] }
    },
    {
      // The revenue of the month moves with every quote accepted by the other
      // specs: the dashboard is checked once they are done.
      name: "dashboard",
      testMatch: ["**/dashboard.spec.ts", "**/dashboard-workshop.spec.ts"],
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "without-email",
      testMatch: "**/quotes-mark-sent.spec.ts",
      // Its quote adds a client.
      dependencies: ["empty-tables"],
      use: { ...devices["Desktop Chrome"], baseURL: withoutEmailURL }
    },
    {
      name: "production",
      testMatch: "**/production.spec.ts",
      // Its PDF test creates a quote, and so a client.
      dependencies: ["empty-tables"],
      use: { baseURL: prodURL }
    }
  ],
  webServer: [
    {
      command: "vp dev --port 3000",
      url: baseURL,
      env: testEnv,
      reuseExistingServer: !process.env.CI
    },
    {
      // A second dev server of the same folder: its process lock bypassed.
      command: "vp dev --port 3100 --strictPort --bypass-lock",
      url: withoutEmailURL,
      env: { ...testEnv, SMTP_URL: "" },
      // Never another server of the port: it would have its email configured.
      reuseExistingServer: false
    },
    {
      command: "vp build && vp preview --port 4173 --strictPort",
      url: prodURL,
      env: testEnv,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    }
  ]
})
