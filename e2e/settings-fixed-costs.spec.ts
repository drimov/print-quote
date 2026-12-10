import type { Page } from "@playwright/test"

import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// One settings row for the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const fixedCosts = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Frais fixes de l’atelier, par mois"
    })
  })

const values = [
  ["Loyer, part de l’atelier", "150,00"],
  ["Taxe foncière, part", "30,00"],
  ["Charges", "25,00"],
  ["Assurances", "25,00"],
  ["Logiciels", "15,00"],
  ["Internet et téléphone", "20,00"],
  ["Équipement amorti", "15,50"],
  ["Heures d’impression par mois", "200"]
] as const

test("saving the fixed costs shows the cost of a print hour", async ({
  page
}) => {
  await openPage(page, "/settings")
  const panel = fixedCosts(page)
  for (const [label, value] of values) await panel.getByLabel(label).fill(value)
  await panel.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Frais fixes enregistrés.")).toBeVisible()
  await expect(
    panel.getByText(
      "Soit 1,40 € ajoutés par heure d’impression (280,50 € ÷ 200 h)."
    )
  ).toBeVisible()
  await reloadPage(page)
  await expect(panel.getByLabel("Loyer, part de l’atelier")).toHaveValue(
    "150,00 €"
  )
})

test("a change left without saving is not kept", async ({ page }) => {
  await openPage(page, "/settings")
  const panel = fixedCosts(page)
  for (const [label, value] of values) await panel.getByLabel(label).fill(value)
  await panel.getByLabel("Loyer, part de l’atelier").fill("160,00")
  await panel.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Frais fixes enregistrés.")).toBeVisible()

  await panel.getByLabel("Loyer, part de l’atelier").fill("999,00")
  await page.getByRole("link", { name: "Devis" }).first().click()
  await expect(
    page.getByRole("heading", { level: 1, name: "Devis", exact: true })
  ).toBeVisible()
  await openPage(page, "/settings")

  await expect(
    fixedCosts(page).getByLabel("Loyer, part de l’atelier")
  ).toHaveValue("160,00 €")
})
