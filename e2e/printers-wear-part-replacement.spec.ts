import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import { expect, test } from "./test"

// The printers, wear parts and replacements tables are shared by the whole
// app: these tests run one after the other, on the printer the first one adds.
test.describe.configure({ mode: "serial" })

// Unique per run: a retry of the serial group adds the printer again.
const model = `Prusa Core One e2e ${Date.now()}`

const card = (page: Page) =>
  page.locator("article").filter({
    has: page.getByRole("heading", { name: model })
  })

const nozzleRow = (page: Page) =>
  card(page).getByRole("row").filter({ hasText: "Buse" })

// Sets the hours the nozzle has done, as the printer can edit them.
async function setNozzleHours(page: Page, hours: string) {
  await card(page).getByRole("button", { name: "Modifier Buse" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Heures déjà faites").fill(hours)
  await form.getByRole("button", { name: "Enregistrer" }).click()
  // The dialog closes once this save is done; the newest toast is the first.
  await expect(form).toBeHidden()
  await expect(page.getByText("Pièce d’usure modifiée.").first()).toBeVisible()
}

// Notes a replacement of the nozzle, on this day and at this price.
async function replaceNozzle(page: Page, day: string, price: string) {
  await card(page)
    .getByRole("button", { name: "Noter le remplacement de Buse" })
    .click()
  const form = page.getByRole("dialog")
  await expect(form.getByText("Remplacement : Buse")).toBeVisible()
  await form.getByLabel("Date", { exact: true }).fill(day)
  await form.getByLabel("Prix payé").fill(price)
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(form).toBeHidden()
  await expect(
    page.getByText("Remplacement noté : compteur remis à 0 h.").first()
  ).toBeVisible()
}

test("a noted replacement restarts the part's counter from 0 h, with a confirmation", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Modèle").fill(model)
  await form.getByLabel("Prix d’achat", { exact: true }).fill("1 200")
  await form.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await form.getByLabel("Puissance moyenne").fill("150 W")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.")).toBeVisible()
  await setNozzleHours(page, "120 h")
  await expect(nozzleRow(page)).toContainText("120 / 500 h")

  await replaceNozzle(page, "2026-12-09", "15")

  await openPage(page, "/printers")
  await expect(nozzleRow(page)).toContainText("0 / 500 h")
})

test("after several replacements, the lifetime shown is the real average between replacements", async ({
  page
}) => {
  await openPage(page, "/printers")
  await setNozzleHours(page, "300 h")
  await replaceNozzle(page, "2026-12-10", "15")
  await setNozzleHours(page, "400 h")
  await replaceNozzle(page, "2026-12-11", "16")

  await openPage(page, "/printers")
  await expect(nozzleRow(page)).toContainText("0 / 350 h")
})
