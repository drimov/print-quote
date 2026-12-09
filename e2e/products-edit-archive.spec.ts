import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"

// Story 22 · Modifier ou archiver un produit. The products table is shared by
// the whole app: these tests run one after the other, on the product the first
// one adds, found by a name of its own for each run.
test.describe.configure({ mode: "serial" })

// A small OrcaSlicer G-code: PETG Prusament, 2 copies of phone-stand.stl, Voron 2.4 350.
const sample = "src/services/__tests__/fixtures/sample.gcode"

const runId = Date.now()
const name = `Silencieux e2e ${runId}`
const editedName = `Silencieux long e2e ${runId}`

const card = (page: Page, productName: string) =>
  page.locator("article").filter({
    has: page.getByRole("heading", { name: productName, exact: true })
  })

const archives = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Archives" })
  })

test("an edited product shows its new name, margin and minutes in the catalog", async ({
  page
}) => {
  await openPage(page, "/products")
  await page.getByRole("button", { name: "Ajouter un produit" }).click()
  const addForm = page.getByRole("dialog", { name: "Nouveau produit" })
  await addForm.getByLabel("Nom", { exact: true }).fill(name)
  await addForm.getByLabel("G-code du plateau").setInputFiles(sample)
  await expect(addForm.getByText("sample.gcode")).toBeVisible()
  await addForm.getByLabel("Marge réelle").fill("50 %")
  await addForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Produit ajouté.").last()).toBeVisible()
  await expect(card(page, name)).toContainText("Marge réelle50 %")

  await card(page, name).getByRole("button", { name: "Modifier" }).click()
  const editForm = page.getByRole("dialog", { name: `Modifier : ${name}` })
  await expect(editForm.getByLabel("Nom", { exact: true })).toHaveValue(name)
  await expect(editForm.getByText("sample.gcode")).toBeVisible()
  await editForm.getByLabel("Nom", { exact: true }).fill(editedName)
  await editForm.getByLabel("Marge réelle").fill("40 %")
  await editForm.getByLabel("Finition (par pièce), minutes").fill("12 min")
  await editForm.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    page
      .getByText(
        "Produit modifié : les prochains devis reprennent ses nouvelles valeurs."
      )
      .last()
  ).toBeVisible()
  await expect(editForm).toBeHidden()
  await openPage(page, "/products")
  await expect(card(page, name)).toHaveCount(0)
  await expect(card(page, editedName)).toContainText("Marge réelle40 %")
  await card(page, editedName).getByRole("button", { name: "Modifier" }).click()
  const reopened = page.getByRole("dialog", {
    name: `Modifier : ${editedName}`
  })
  await expect(
    reopened.getByLabel("Finition (par pièce), minutes")
  ).toHaveValue("12 min")
  await reopened.getByRole("button", { name: "Annuler" }).click()
})

test("an archived product leaves the catalog for the archives, then comes back once restored", async ({
  page
}) => {
  await openPage(page, "/products")
  await card(page, editedName).getByRole("button", { name: "Archiver" }).click()

  await expect(
    page
      .getByText(
        `${editedName} archivé : retiré du catalogue, les devis qui l’utilisent ne changent pas.`
      )
      .last()
  ).toBeVisible()
  await openPage(page, "/products")
  await expect(card(page, editedName)).toHaveCount(0)
  await page.getByRole("button", { name: /^Archives/ }).click()
  const archived = archives(page).locator("div").filter({ hasText: editedName })
  await expect(archived).toBeVisible()

  await archived.getByRole("button", { name: "Restaurer" }).click()

  await expect(page.getByText(`${editedName} restauré.`).last()).toBeVisible()
  await openPage(page, "/products")
  await expect(card(page, editedName)).toContainText("Marge réelle40 %")
})
