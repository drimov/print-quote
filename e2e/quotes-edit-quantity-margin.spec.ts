import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { costOf as cost, createDraftQuote, salePriceOf } from "./quotes"

// The quote is created by the first test and edited by the next one: they
// run one after the other. Its amounts depend on the settings other specs
// change in parallel: only amounts of this quote are compared.
test.describe.configure({ mode: "serial" })

const run = Date.now()
let quoteNumber = ""

const piece = (page: Page) => page.getByRole("region", { name: /support-/ })
const salePrice = (page: Page) => salePriceOf(piece(page))

test("a quantity outside 1 to 999 is refused, and nothing is saved", async ({
  page
}) => {
  quoteNumber = await createDraftQuote(page, run)
  await openPage(page, `/quotes/${quoteNumber}`)

  await piece(page).getByLabel("Quantité").fill("1000")
  await piece(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(
    piece(page).getByText("La quantité va de 1 à 999, en nombre entier.")
  ).toBeVisible()

  await page.reload()
  await expect(piece(page).getByLabel("Quantité")).toHaveValue("10")
})

test("another quantity and another real margin recalculate the line, kept after a reload", async ({
  page
}) => {
  await openPage(page, `/quotes/${quoteNumber}`)
  // A setting changed in parallel since the quote was calculated: the
  // quantity changes once it is recalculated.
  const recalculate = page.getByRole("button", { name: "Recalculer" }).first()
  if (await recalculate.isVisible()) {
    await recalculate.click()
    await expect(
      page.getByText("Brouillon recalculé avec les réglages actuels.")
    ).toBeVisible()
  }
  const filamentBefore = await cost(page, "Filament")
  const priceBefore = await salePrice(page)

  await piece(page).getByLabel("Quantité").fill("20")
  await piece(page).getByLabel("Marge réelle").fill("60 %")
  await piece(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Pièce enregistrée.")).toBeVisible()

  await page.reload()
  await expect(
    piece(page).getByRole("heading", { name: `20 × support-${run}` })
  ).toBeVisible()
  await expect(piece(page).getByLabel("Quantité")).toHaveValue("20")
  await expect(piece(page).getByLabel("Marge réelle")).toHaveValue("60 %")
  // Twice the filament, to the cent; the price is the cost price / (1 − 60 %).
  expect(
    Math.abs((await cost(page, "Filament")) - 2 * filamentBefore)
  ).toBeLessThanOrEqual(1)
  const costPrice = await cost(page, "Coût de revient")
  expect(await salePrice(page)).toBe(Math.round((costPrice * 100) / 40))
  expect(await salePrice(page)).toBeGreaterThan(priceBefore)
})
