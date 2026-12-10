import type { Page } from "@playwright/test"

import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// One settings row for the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const group = (page: Page, title: string) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: title })
  })

test("the kWh price keeps its 4 decimals once saved", async ({ page }) => {
  await openPage(page, "/settings")
  const panel = group(page, "Électricité et consommables")
  await panel.getByLabel("Prix du kWh").fill("0,1948")
  await panel.getByLabel("Consommables (colle, alcool…) par heure").fill("0,10")
  await panel.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    page.getByText("Électricité et consommables enregistrés.")
  ).toBeVisible()
  await reloadPage(page)
  await expect(
    group(page, "Électricité et consommables").getByLabel("Prix du kWh")
  ).toHaveValue("0,1948 €")
})

test("the print time rounding chosen is kept once saved", async ({ page }) => {
  await openPage(page, "/settings")
  const panel = group(page, "Temps d’impression")
  await panel
    .getByRole("button", { name: "Arrondi à l’heure supérieure" })
    .click()
  await panel.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Temps d’impression enregistré.")).toBeVisible()
  await reloadPage(page)
  await expect(
    group(page, "Temps d’impression").getByRole("button", {
      name: "Arrondi à l’heure supérieure"
    })
  ).toHaveAttribute("aria-pressed", "true")
})
