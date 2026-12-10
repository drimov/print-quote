import type { Page } from "@playwright/test"

import { openPage, summaryRow, taggedGcode } from "./helpers"
import { centsOf, createDraftQuote } from "./quotes"
import { expect, test } from "./test"

// The draft is created by the first test, its second piece added there, then
// read by the next ones: they run one after the other. Its amounts depend on
// the settings other specs change in parallel: only amounts of this quote are
// compared.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const firstPiece = `999 × support-${run}`
const secondPiece = `500 × piece-${run}`
let quoteNumber = ""

const pieceButton = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}`) })
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true })
// The sale price of the piece shown in the panel.
const salePrice = async (page: Page, name: string) =>
  centsOf(
    (await panel(page, name)
      .locator("dl > div")
      .filter({ has: page.getByText("Prix de vente HT", { exact: true }) })
      .locator("dd")
      .textContent()) ?? ""
  )
const total = async (page: Page) =>
  centsOf(
    (await page
      .getByRole("complementary")
      .getByText("Total HT", { exact: true })
      .locator("xpath=following-sibling::p")
      .textContent()) ?? ""
  )

test("a piece added to a draft from a G-code appears in its list of pieces", async ({
  page
}) => {
  // 999 pieces: a total far above any minimum price of the settings.
  quoteNumber = await createDraftQuote(page, run, { quantity: "999" })

  await openPage(page, `/quotes/${quoteNumber}`)
  await page.getByRole("link", { name: "Ajouter une pièce" }).click()
  await expect(page).toHaveURL(
    new RegExp(`/quotes/new\\?quote=${quoteNumber}$`)
  )
  await expect(
    page.getByRole("heading", { level: 1, name: "Ajouter une pièce" })
  ).toBeVisible()
  await expect(page.getByText(`Au devis ${quoteNumber} :`)).toBeVisible()

  // The same profile, spool and printer, another part.
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `piece-${run}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(taggedGcode(String(run)))
  })
  await expect(summaryRow(page, "Bobine")).toContainText(
    `PETG Atelier${run} orange`
  )
  await expect(summaryRow(page, "Imprimante")).toContainText(`Core One ${run}`)
  await expect(page.getByRole("combobox", { name: "Client" })).toHaveCount(0)
  await expect(page.getByLabel("Désignation")).toHaveValue(`piece-${run}`)
  await page.getByLabel("Marge réelle").fill("40 %")
  await page.getByLabel("Quantité").fill("500")
  await page.getByRole("button", { name: "Ajouter la pièce" }).click()

  await expect(page.getByText("Pièce ajoutée.").last()).toBeVisible()
  await expect(page).toHaveURL(
    new RegExp(`/quotes/${quoteNumber}\\?line=\\d+$`)
  )
  await expect(pieceButton(page, firstPiece)).toBeVisible()
  await expect(pieceButton(page, secondPiece)).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await expect(panel(page, secondPiece)).toBeVisible()

  // Saved on the server: still there once the quote is opened again.
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(pieceButton(page, firstPiece)).toBeVisible()
  await expect(pieceButton(page, secondPiece)).toBeVisible()
})

test("with several pieces, the total is the sum of the prices of the pieces, before adjustments", async ({
  page
}) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, `/quotes/${quoteNumber}`)

  await pieceButton(page, firstPiece).click()
  const first = await salePrice(page, firstPiece)
  await pieceButton(page, secondPiece).click()
  const second = await salePrice(page, secondPiece)

  expect(first).toBeGreaterThan(0)
  expect(second).toBeGreaterThan(0)
  // No rush surcharge nor discount on a new quote.
  await expect(page.getByText("Sous-total des pièces")).toHaveCount(0)
  expect(await total(page)).toBe(first + second)
})

test("choosing a piece shows its panel", async ({ page }) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(panel(page, firstPiece)).toBeVisible()

  await pieceButton(page, secondPiece).click()
  await expect(panel(page, secondPiece)).toBeVisible()
  await expect(panel(page, firstPiece)).toHaveCount(0)
  await expect(pieceButton(page, secondPiece)).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await expect(panel(page, secondPiece).getByLabel("Quantité")).toHaveValue(
    "500"
  )

  await pieceButton(page, firstPiece).click()
  await expect(panel(page, firstPiece)).toBeVisible()
  await expect(panel(page, secondPiece)).toHaveCount(0)
})
