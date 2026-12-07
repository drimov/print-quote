import { expect, test } from "@playwright/test"

test("an unknown URL shows the French not-found page", async ({ page }) => {
  await page.goto("/cette-page-n-existe-pas")

  await expect(
    page.getByRole("heading", { name: "Page introuvable" })
  ).toBeVisible()
  await expect(page.getByText("Not Found")).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Retour à l’accueil" })
  ).toHaveAttribute("href", "/")
})
