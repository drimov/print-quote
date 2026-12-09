import type { Page } from "@playwright/test"

// Opens a page and waits until React has hydrated it: before that, a click or
// a typed value is lost.
export async function openPage(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState("networkidle")
}

// A row of the sliced file's summary, found by its label.
export const summaryRow = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByText(label, { exact: true }) })

// The "Archives" section of a list page.
export const archives = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Archives" })
  })
