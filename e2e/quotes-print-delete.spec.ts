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

// Serial, as every quote spec. Its tag adds a digit to the time of the run:
// another spec started a millisecond later never shares it.
test.describe.configure({ mode: "serial" })

const tag = Date.now() * 10 + 2
const spoolName = `PETG Atelier${tag} orange`

// The spool's weight left, on /spools.
async function expectSpoolLeft(page: Page, text: string) {
  await openPage(page, "/spools")
  await expect(
    page.locator("article").filter({ hasText: spoolName }).getByText(text)
  ).toBeVisible()
}

// The use of the nozzle of the quote's printer, on /printers.
async function expectNozzleUse(page: Page, use: RegExp) {
  await openPage(page, "/printers")
  const printer = page.locator("article").filter({
    has: page.getByRole("heading", { name: `Core One ${tag}` })
  })
  await expect(
    printer
      .getByRole("row")
      .filter({ hasText: "Buse" })
      .getByRole("cell")
      .nth(2)
  ).toHaveText(use)
}

test("deleting a print gives its weight back to the spool and takes its hours off the wear parts", async ({
  page
}) => {
  await saveE2eSender(page)
  const quoteNumber = await createDraftQuote(page, tag)
  await sendDraftQuote(page, quoteNumber)
  await acceptSentQuote(page, quoteNumber)
  await recordQuotePrint(page, { spoolName, weight: "95 g", failed: false })

  await expectSpoolLeft(page, "905 g restants")
  // One plate of 2 h 05 (the sample G-code) on a new nozzle.
  await expectNozzleUse(page, /^2 h 05 \//)

  await openPage(page, `/quotes/${quoteNumber}`)
  const prints = page.getByRole("region", { name: "Impressions enregistrées" })
  await prints
    .getByRole("listitem")
    .filter({ hasText: "95 g de PETG" })
    .getByRole("button", { name: "Supprimer" })
    .click()

  await expect(
    page.getByText(
      `Impression supprimée : 95 g rendus à la bobine ${spoolName}.`
    )
  ).toBeVisible()
  await expect(prints).toBeHidden()
  await expectSpoolLeft(page, "1 000 g restants")
  // Its hours no longer count in the use of the wear parts.
  await expectNozzleUse(page, /^0 \//)
})
