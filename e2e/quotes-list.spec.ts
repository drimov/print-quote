import type { Page } from "@playwright/test"

import { createQuote, openPage } from "./helpers"
import { expect, test } from "./test"

// The quotes and clients tables are shared with the other specs: these tests
// run one after the other and only look for the quote of this run, by its
// subject.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const subject = `Liste des devis ${run}`

let quoteNumber = ""
let company = ""
let clientPath = ""

// The row of this run's quote in a list.
const quoteRow = (page: Page) =>
  page.getByRole("link", { name: new RegExp(subject) })

test("a new draft shows in the drafts tab of the list, with its badge", async ({
  page
}) => {
  ;({ quoteNumber, company } = await createQuote(page, `${run}`, subject))

  await openPage(page, "/quotes")
  await expect(quoteRow(page)).toBeVisible()
  await page.getByRole("tab", { name: "Brouillons" }).click()
  const row = quoteRow(page)
  await expect(row).toContainText(quoteNumber)
  await expect(row).toContainText(company)
  await expect(row).toContainText("Brouillon")
  for (const tab of ["Envoyés", "Acceptés", "Refusés", "Annulés"]) {
    await page.getByRole("tab", { name: tab }).click()
    await expect(quoteRow(page)).toBeHidden()
  }

  await page.getByRole("tab", { name: "Brouillons" }).click()
  await quoteRow(page).click()
  await expect(
    page.getByRole("heading", { level: 1, name: quoteNumber })
  ).toBeVisible()
})

test("the client's record lists its quotes", async ({ page }) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, "/clients")
  await page.getByRole("link", { name: new RegExp(company) }).click()
  await expect(page.getByRole("heading", { name: company })).toBeVisible()
  clientPath = new URL(page.url()).pathname

  const row = page.getByRole("link", { name: new RegExp(quoteNumber) })
  await expect(row).toContainText(subject)
  await expect(row).toContainText("Brouillon")
})

test("a client with quotes can only be archived, and its quotes stay", async ({
  page
}) => {
  expect(clientPath).not.toBe("")
  await openPage(page, clientPath)
  await expect(page.getByRole("button", { name: /Supprimer/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Archiver" }).click()
  await expect(page).toHaveURL(/\/clients$/)

  await openPage(page, clientPath)
  await expect(page.getByRole("button", { name: "Restaurer" })).toBeVisible()
  await page.getByRole("link", { name: new RegExp(quoteNumber) }).click()
  await expect(
    page.getByRole("heading", { level: 1, name: quoteNumber })
  ).toBeVisible()

  await openPage(page, "/quotes")
  await expect(quoteRow(page)).toContainText(company)
})
