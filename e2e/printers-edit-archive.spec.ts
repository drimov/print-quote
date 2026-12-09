import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"

// Story 5 · Modifier ou archiver une imprimante. The printers table is shared
// by the whole app: these tests run one after the other, on the printer the
// first one adds, found by its own model.
test.describe.configure({ mode: "serial" })

const model = "Voron 2.4 e2e archive"

const card = (page: Page) =>
  page.locator("article").filter({
    has: page.getByRole("heading", { name: model })
  })

const archives = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Archives" })
  })

test("an edited purchase price computes the hourly depreciation again", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const addForm = page.getByRole("dialog")
  await addForm.getByLabel("Modèle").fill(model)
  await addForm.getByLabel("Prix d’achat", { exact: true }).fill("1 650")
  await addForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await addForm.getByLabel("Puissance moyenne").fill("180 W")
  await addForm.getByLabel("Améliorations").fill("250")
  await addForm.getByLabel("Valeur de revente").fill("400")
  await addForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.")).toBeVisible()
  await expect(card(page).getByText("amortissement 0,19 €/h")).toBeVisible()

  await card(page)
    .getByRole("button", { name: "Modifier", exact: true })
    .click()
  const editForm = page.getByRole("dialog")
  await expect(editForm.getByText(`Modifier : ${model}`)).toBeVisible()
  await editForm.getByLabel("Prix d’achat", { exact: true }).fill("2 050")
  await editForm.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Imprimante modifiée.")).toBeVisible()
  await openPage(page, "/printers")
  await expect(card(page).getByLabel("Prix d’achat")).toHaveValue("2 050,00 €")
  await expect(card(page).getByText("amortissement 0,24 €/h")).toBeVisible()
})

test("an archived printer leaves the list for the archives, then comes back once restored", async ({
  page
}) => {
  await openPage(page, "/printers")
  await card(page).getByRole("button", { name: "Archiver" }).click()

  await expect(
    page.getByText(
      `${model} archivée : elle n’est plus proposée pour un nouveau devis.`
    )
  ).toBeVisible()
  await openPage(page, "/printers")
  await expect(card(page)).toHaveCount(0)
  await page.getByRole("button", { name: /^Archives/ }).click()
  const archived = archives(page).locator("div").filter({ hasText: model })
  await expect(archived).toBeVisible()

  await archived.getByRole("button", { name: "Restaurer" }).click()

  await expect(page.getByText(`${model} restaurée.`)).toBeVisible()
  await openPage(page, "/printers")
  await expect(card(page).getByText("amortissement 0,24 €/h")).toBeVisible()
})
