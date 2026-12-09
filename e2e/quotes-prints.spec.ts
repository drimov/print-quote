import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote, ensureSender, sendDraftQuote } from "./quotes"

// The tests run one after the other, on the quote the first one accepts.
// Their tag adds a digit to the time of the run: another spec started a
// millisecond later never shares it.
test.describe.configure({ mode: "serial" })

const tag = Date.now() * 10 + 1
const spoolName = `PETG Atelier${tag} orange`
let quoteNumber = ""

const summary = (page: Page) => page.getByRole("complementary")

// Records a print of the quote's piece from its dialog: its weight, failed or
// not; the day and the spool stay as prefilled (today, the piece's spool).
async function recordPrint(page: Page, weight: string, failed: boolean) {
  await summary(page)
    .getByRole("button", { name: "Enregistrer une impression" })
    .click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByLabel("Bobine utilisée")).toContainText(spoolName)
  await dialog.getByLabel("Filament utilisé").fill(weight)
  if (failed) await dialog.getByRole("button", { name: "Ratée" }).click()
  await dialog.getByRole("button", { name: "Enregistrer et déduire" }).click()
  await expect(dialog).toBeHidden()
}

test("an accepted quote records a succeeded print, deducted from its spool", async ({
  page
}) => {
  await ensureSender(page, `devis-${tag}@atelier.test`)
  quoteNumber = await createDraftQuote(page, tag)
  await sendDraftQuote(page, quoteNumber)
  await summary(page).getByRole("button", { name: "Marquer accepté" }).click()
  await expect(
    page
      .locator("header")
      .filter({ hasText: quoteNumber })
      .getByText("Accepté", { exact: true })
  ).toBeVisible()

  await recordPrint(page, "95 g", false)

  await expect(
    page.getByText(`95 g déduits de la bobine ${spoolName}.`)
  ).toBeVisible()
})

test("a failed print counts in the cost of the month's failed prints", async ({
  page
}) => {
  await openPage(page, `/quotes/${quoteNumber}`)

  await recordPrint(page, "40", true)

  await expect(
    page.getByText(
      new RegExp(
        `^Impression ratée enregistrée : 40 g déduits de la bobine ${spoolName}\\. Impressions ratées d(e |’)\\p{L}+ : [\\d  ]+,\\d{2} €\\.$`,
        "u"
      )
    )
  ).toBeVisible()
})

test("the prints show under « Impressions enregistrées »", async ({ page }) => {
  await openPage(page, `/quotes/${quoteNumber}`)

  const items = page
    .getByRole("region", { name: "Impressions enregistrées" })
    .getByRole("listitem")
  await expect(items).toHaveCount(2)
  await expect(items.nth(0)).toHaveText(
    new RegExp(`^\\d{1,2} \\S+ : support-${tag}, 95 g de PETG, réussie$`)
  )
  await expect(items.nth(1)).toHaveText(
    new RegExp(`^\\d{1,2} \\S+ : support-${tag}, 40 g de PETG, ratée$`)
  )
})

test("both prints are deducted from the spool, and their hours move on the printer's wear parts", async ({
  page
}) => {
  await openPage(page, "/spools")
  await expect(
    page
      .locator("article")
      .filter({ hasText: spoolName })
      .getByText("865 g restants")
  ).toBeVisible()

  // Two plates of 2 h 05 (the sample G-code) on a new nozzle.
  await openPage(page, "/printers")
  const printer = page.locator("article").filter({
    has: page.getByRole("heading", { name: `Core One ${tag}` })
  })
  await expect(
    printer.getByRole("row").filter({ hasText: "Buse" })
  ).toContainText("4 h 10 /")
})
