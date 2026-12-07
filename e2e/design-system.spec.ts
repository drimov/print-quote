import { expect, test } from "@playwright/test"

test("the design system page switches between light and dark", async ({
  page
}) => {
  await page.goto("/design-system")
  const html = page.locator("html")

  // The first click can land before hydration: retry it until it takes.
  await expect(async () => {
    await page.getByRole("button", { name: "Sombre" }).click()
    await expect(html).toHaveClass(/\bdark\b/, { timeout: 1000 })
  }).toPass()

  await page.getByRole("button", { name: "Clair" }).click()
  await expect(html).toHaveClass(/\blight\b/)
  await expect(html).not.toHaveClass(/\bdark\b/)
})
