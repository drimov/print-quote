import type { Page } from "@playwright/test"

// Opens a page and waits until React has hydrated it: before that, a click or
// a typed value is lost.
export async function openPage(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState("networkidle")
}
