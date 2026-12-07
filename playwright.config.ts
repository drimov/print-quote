import { defineConfig, devices } from "@playwright/test"

const baseURL = "http://localhost:3000"
const prodURL = "http://localhost:4173"

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    {
      name: "chromium",
      testIgnore: "**/production.spec.ts",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "production",
      testMatch: "**/production.spec.ts",
      use: { baseURL: prodURL }
    }
  ],
  webServer: [
    {
      command: "vp dev --port 3000",
      url: baseURL,
      reuseExistingServer: !process.env.CI
    },
    {
      command: "vp build && vp preview --port 4173 --strictPort",
      url: prodURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    }
  ]
})
