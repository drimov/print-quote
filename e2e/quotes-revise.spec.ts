import { expect, test } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote, ensureSender, sendDraftQuote } from "./quotes"

// The tests run one after the other, on a quote of this run: the second opens
// the quote the first cancelled.
test.describe.configure({ mode: "serial" })

const run = Date.now()
let original = ""
let copy = ""

test("« Modifier » cancels a sent quote and opens its draft copy, with a new number", async ({
  page
}) => {
  original = await createDraftQuote(page, run)
  await ensureSender(page, `devis-${run}@atelier.test`)
  await sendDraftQuote(page, original)

  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Modifier" })
    .click()

  await expect(
    page.getByText(
      new RegExp(
        `^${original} annulé\\. Brouillon D-\\d{8}-\\d{2} créé pour le modifier, à renvoyer\\.$`
      )
    )
  ).toBeVisible()
  await expect(page).not.toHaveURL(new RegExp(`/quotes/${original}$`))
  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  copy = new URL(page.url()).pathname.split("/").pop() ?? ""
  const header = page.locator("header").filter({ hasText: copy })
  await expect(header.getByText("Brouillon", { exact: true })).toBeVisible()
  await expect(
    page.getByRole("heading", { name: `10 × support-${run}` })
  ).toBeVisible()
  await expect(
    page
      .getByRole("complementary")
      .getByRole("button", { name: "Envoyer au client" })
  ).toBeVisible()
})

test("the cancelled quote shows the version that replaces it, and leads to it", async ({
  page
}) => {
  await openPage(page, `/quotes/${original}`)
  const header = page.locator("header").filter({ hasText: original })
  await expect(header.getByText("Annulé", { exact: true })).toBeVisible()
  const note = page.getByText(/^Annulé le /)
  await expect(note).toHaveText(
    new RegExp(`^Annulé le \\d{1,2} \\S+ : remplacé par ${copy}\\.$`)
  )
  await expect(
    page.getByRole("complementary").getByRole("button", { name: "Modifier" })
  ).toBeHidden()

  await note.getByRole("link", { name: copy }).click()
  await expect(page).toHaveURL(new RegExp(`/quotes/${copy}$`))
})
