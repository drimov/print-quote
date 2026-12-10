import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import { expect, test } from "./test"

// One spools table for the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const card = (page: Page, name: string) =>
  page.locator("article").filter({ hasText: name })

async function newSpool(page: Page, values: Record<string, string>) {
  await openPage(page, "/spools")
  await page.getByRole("button", { name: "Ajouter une bobine" }).click()
  const dialog = page.getByRole("dialog")
  for (const [label, value] of Object.entries(values))
    await dialog.getByLabel(label, { exact: true }).fill(value)
  return dialog
}

test("a spool without weight weighs 1 000 g and takes the palette color name", async ({
  page
}) => {
  const dialog = await newSpool(page, {
    Matériau: "PETG",
    Marque: "Prusament",
    "Poids de filament": "",
    "Prix d’achat": "29,99"
  })
  await dialog.getByRole("button", { name: "Bleu" }).click()
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()
  const petg = card(page, "PETG Prusament bleu")
  await expect(petg.getByText("sur 1 000 g")).toBeVisible()
  await expect(petg.getByText("29,99 € le kg, alerte sous 150 g")).toBeVisible()
  await expect(petg.locator("circle").first()).toHaveAttribute(
    "fill",
    "#1e66d0"
  )
})

test("a color out of the palette keeps its tint and typed name", async ({
  page
}) => {
  const dialog = await newSpool(page, {
    Matériau: "PLA",
    Marque: "Sunlu",
    "Prix d’achat": "16,99"
  })
  await dialog.getByLabel("Choisir une autre couleur").fill("#7b4fd6")
  await dialog.getByLabel("Nom de la couleur").fill("violet aubergine")
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()
  const pla = card(page, "PLA Sunlu violet aubergine")
  await expect(pla).toBeVisible()
  await expect(pla.locator("circle").first()).toHaveAttribute("fill", "#7b4fd6")
})

test("a price of 0 is refused", async ({ page }) => {
  const dialog = await newSpool(page, {
    Matériau: "ABS",
    Marque: "Artillery",
    "Prix d’achat": "0"
  })
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    dialog.getByText("Le prix d’achat doit être supérieur à 0.")
  ).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(card(page, "ABS Artillery")).toHaveCount(0)
})

test("a spool under its alert threshold is flagged to buy again", async ({
  page
}) => {
  const dialog = await newSpool(page, {
    Matériau: "ASA",
    Marque: "Polymaker",
    "Poids de filament": "100 g",
    "Prix d’achat": "26,50",
    "Seuil d’alerte": "150 g"
  })
  await dialog.getByRole("button", { name: "Noir" }).click()
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()
  const asa = card(page, "ASA Polymaker noir")
  await expect(asa.getByText("à racheter")).toBeAttached()
  await expect(
    card(page, "PETG Prusament bleu").getByText("à racheter")
  ).toHaveCount(0)
})
