import type { Page } from "@playwright/test"

import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// The printers and wear parts tables are shared by the whole app: these tests
// run one after the other, on the printer the first one adds.
test.describe.configure({ mode: "serial" })

const model = "Voron Trident e2e"

const card = (page: Page) =>
  page.locator("article").filter({
    has: page.getByRole("heading", { name: model })
  })

test("a new printer comes with the usual wear parts, as corrected", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Modèle").fill(model)
  await form.getByLabel("Prix d’achat", { exact: true }).fill("1 200")
  await form.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await form.getByLabel("Puissance moyenne").fill("150 W")
  await expect(form.getByLabel("Prix : Buse")).toHaveValue("15,00 €")
  await form.getByLabel("Prix : Buse").fill("18")
  await form.getByRole("button", { name: "Retirer Hotend" }).click()
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Imprimante ajoutée.")).toBeVisible()
  await reloadPage(page)
  const printer = card(page)
  await expect(printer.getByRole("row")).toHaveCount(5)
  await expect(
    printer.getByRole("row").filter({ hasText: "Buse" })
  ).toContainText("18,00 €")
  await expect(printer.getByText("Hotend")).toHaveCount(0)
})

test("a part with 444 h done out of 480 h shows its usage and an end-of-life alert", async ({
  page
}) => {
  await openPage(page, "/printers")
  await card(page)
    .getByRole("button", { name: "Ajouter une pièce d’usure" })
    .click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Pièce").fill("Buse acier trempé")
  await form.getByLabel("Prix", { exact: true }).fill("25")
  await form.getByLabel("Durée de vie", { exact: true }).fill("480 h")
  await form.getByLabel("Heures déjà faites").fill("444 h")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Pièce d’usure ajoutée.")).toBeVisible()
  await reloadPage(page)
  await expect(card(page).getByText("444 / 480 h")).toBeVisible()
  await expect(
    card(page).getByText(
      "Buse acier trempé à changer dans environ 36 h (444 h sur 480 h)."
    )
  ).toBeVisible()
})

test("a deleted part leaves the table and the hourly wear is computed again", async ({
  page
}) => {
  await openPage(page, "/printers")
  const printer = card(page)
  await expect(printer.getByText(/\+ usure 0,14 €\/h$/)).toBeVisible()

  await printer
    .getByRole("button", { name: "Supprimer Buse acier trempé" })
    .click()

  await expect(
    page.getByText(
      "Buse acier trempé supprimée de la liste des pièces d’usure."
    )
  ).toBeVisible()
  await reloadPage(page)
  await expect(card(page).getByText("Buse acier trempé")).toHaveCount(0)
  await expect(card(page).getByText(/\+ usure 0,09 €\/h$/)).toBeVisible()
})
