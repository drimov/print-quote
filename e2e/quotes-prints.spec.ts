import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import {
  acceptSentQuote,
  createDraftQuote,
  recordQuotePrint,
  saveE2eSender,
  sendDraftQuote
} from "./quotes"
import { expect, test } from "./test"

// The tests run one after the other, on the quote the first one accepts.
// Their tag adds a digit to the time of the run: another spec started a
// millisecond later never shares it.
test.describe.configure({ mode: "serial" })

const tag = Date.now() * 10 + 1
const spoolName = `PETG Atelier${tag} orange`
let quoteNumber = ""

const recordPrint = (page: Page, weight: string, failed: boolean) =>
  recordQuotePrint(page, { spoolName, weight, failed })

test("an accepted quote records a succeeded print, deducted from its spool", async ({
  page
}) => {
  await saveE2eSender(page)
  quoteNumber = await createDraftQuote(page, tag)
  await sendDraftQuote(page, quoteNumber)
  await acceptSentQuote(page, quoteNumber)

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
  // The text of each print, before its « Supprimer » (story 32).
  await expect(
    items
      .nth(0)
      .getByText(
        new RegExp(`^\\d{1,2} \\S+ : support-${tag}, 95 g de PETG, réussie$`)
      )
  ).toBeVisible()
  await expect(
    items
      .nth(1)
      .getByText(
        new RegExp(`^\\d{1,2} \\S+ : support-${tag}, 40 g de PETG, ratée$`)
      )
  ).toBeVisible()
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
