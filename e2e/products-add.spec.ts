import { expect, test } from "@playwright/test"

import { openPage } from "./helpers"

// The products table is emptied by the global setup: these tests run one after
// the other, the empty catalog first.
test.describe.configure({ mode: "serial" })

// A small OrcaSlicer G-code: PETG Prusament, 2 copies of phone-stand.stl, Voron 2.4 350.
const sample = "src/services/__tests__/fixtures/sample.gcode"

const minuteLabels = [
  "Design et réparation (par lot), minutes",
  "Préparation dans le slicer (par lot), minutes",
  "Lancement (par plateau), minutes",
  "Retrait et supports (par pièce), minutes",
  "Finition (par pièce), minutes",
  "Contrôle qualité (par pièce), minutes"
]

test("with no product, the catalog invites to add one", async ({ page }) => {
  await openPage(page, "/products")

  await expect(
    page.getByText(
      "Aucun produit. Ajoutez-en un avec le G-code de son plateau et sa marge réelle."
    )
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Ajouter un produit" })
  ).toBeVisible()
})

test("a product saved with its G-code and margin appears in the catalog with its print settings", async ({
  page
}) => {
  await openPage(page, "/products")
  await page.getByRole("button", { name: "Ajouter un produit" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau produit" })
  for (const [index, value] of [
    "0 min",
    "10 min",
    "5 min",
    "3 min",
    "5 min",
    "2 min"
  ].entries())
    await expect(form.getByLabel(minuteLabels[index] ?? "")).toHaveValue(value)

  await form.getByLabel("Nom", { exact: true }).fill("Support de téléphone")
  await form.getByLabel("G-code du plateau").setInputFiles(sample)
  await expect(form.getByText("sample.gcode")).toBeVisible()
  await expect(form.getByText("0,20 mm · 25 % · 4 parois")).toBeVisible()
  await form.getByLabel("Marge réelle").fill("50 %")
  await form.getByLabel("Finition (par pièce), minutes").fill("12 min")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Produit ajouté.")).toBeVisible()
  await expect(form).toBeHidden()
  await openPage(page, "/products")
  const card = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Support de téléphone" })
  })
  await expect(card).toContainText("PETG Prusament, 5,67 g par pièce")
  await expect(card).toContainText(
    "Voron 2.4 350, plateau de 2 h 05 pour 2 pièce(s)"
  )
  await expect(card).toContainText(
    "Réglages d’impression : 0,20 mm · 25 % · 4 parois"
  )
  await expect(card).toContainText("Marge réelle50 %")
})

test("a product without a name, or with a margin above 95 %, is refused", async ({
  page
}) => {
  await openPage(page, "/products")
  await page.getByRole("button", { name: "Ajouter un produit" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau produit" })
  await form.getByLabel("G-code du plateau").setInputFiles(sample)
  await expect(form.getByText("sample.gcode")).toBeVisible()
  await form.getByLabel("Marge réelle").fill("96 %")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    form.getByText("Le nom est obligatoire, 80 caractères au plus.")
  ).toBeVisible()
  await expect(form.getByText("La marge réelle va de 0 à 95 %.")).toBeVisible()
  await form.getByRole("button", { name: "Annuler" }).click()
  await expect(page.getByRole("article")).toHaveCount(1)
})
