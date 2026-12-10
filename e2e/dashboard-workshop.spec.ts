import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import {
  createDraftQuote,
  recordQuotePrint,
  saveE2eSender,
  sendDraftQuote
} from "./quotes"
import { expect, test } from "./test"

// The tests run one after the other, on the quote the first one creates.
// Other specs create quotes, spools and prints: this one finds its own quote
// and printer by name, and compares the workshop of the month before and
// after its own print, never an absolute value.
test.describe.configure({ mode: "serial" })

const tag = Date.now() * 10 + 2
const printerModel = `Core One ${tag}`
let quoteNumber = ""

const followedPanel = (page: Page) =>
  page.getByRole("heading", { name: "Devis à suivre" }).locator("..")

const workshopPanel = (page: Page) =>
  page.getByRole("heading", { name: "Atelier ce mois-ci" }).locator("..")

// A figure of the workshop, as a whole number: "42 h 05" → 2525 minutes,
// "1 040 g" → 1040, "2 · 3,12 €" → 2.
async function workshopFigure(page: Page, label: string) {
  const text =
    (await workshopPanel(page)
      .getByText(label, { exact: true })
      .locator("xpath=following-sibling::span[1]")
      .textContent()) ?? ""
  const hours = /^([\d\s  ]+) h(?: (\d{2}))?$/u.exec(text)
  if (hours?.[1])
    return Number(hours[1].replace(/\D/g, "")) * 60 + Number(hours[2] ?? 0)
  return Number((text.split("·")[0] ?? "").replace(/\D/g, ""))
}

async function workshop(page: Page) {
  await openPage(page, "/")
  return {
    minutes: await workshopFigure(page, "Heures d’impression"),
    grams: await workshopFigure(page, "Filament consommé"),
    failed: await workshopFigure(page, "Impressions ratées"),
    spools: await workshopFigure(page, "Bobines à racheter")
  }
}

test("the quotes to follow show the first 5, with a link to all of them", async ({
  page
}) => {
  // Six quotes to create: three times the usual time.
  test.slow()
  await saveE2eSender(page)
  quoteNumber = await createDraftQuote(page, tag)
  // Six drafts at least, whatever the other specs created.
  for (const rank of [1, 2, 3, 4, 5])
    await createDraftQuote(page, Number(`${tag}${rank}`))

  await openPage(page, "/")
  const panel = followedPanel(page)
  await expect(
    panel.getByRole("link", { name: /^D-\d{8}-\d{2}/u })
  ).toHaveCount(5)
  const more = panel.getByRole("link", {
    name: /^Voir les \d+ devis à suivre$/u
  })
  const count = Number(/\d+/u.exec((await more.textContent()) ?? "")?.[0])
  expect(count).toBeGreaterThanOrEqual(6)

  await more.click()
  await expect(page).toHaveURL(/\/quotes$/u)
})

test("a failed print counts in the workshop of the month, brings its spool under its threshold and moves its printer's wear part past its lifetime", async ({
  page
}) => {
  // 479 h done out of 480 h: at its end of life.
  await openPage(page, "/printers")
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: printerModel, exact: true })
    })
    .getByRole("button", { name: "Ajouter une pièce d’usure" })
    .click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Pièce").fill("Buse e2e")
  await form.getByLabel("Prix", { exact: true }).fill("12")
  await form.getByLabel("Durée de vie", { exact: true }).fill("480 h")
  await form.getByLabel("Heures déjà faites").fill("479 h")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Pièce d’usure ajoutée.")).toBeVisible()

  const before = await workshop(page)
  await expect(
    workshopPanel(page).getByRole("link", {
      name: `${printerModel} : Buse e2e à changer dans environ 1 h`
    })
  ).toBeVisible()
  await sendDraftQuote(page, quoteNumber)
  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Marquer accepté" })
    .click()
  await expect(
    page.getByText(new RegExp(`^${quoteNumber} accepté`))
  ).toBeVisible()
  // 900 g of the new 1 000 g spool: 100 g left, under its 150 g threshold.
  await recordQuotePrint(page, { quoteNumber, weight: "900", failed: true })

  const after = await workshop(page)
  // One plate of the sample G-code: 2 h 05.
  expect(after.minutes - before.minutes).toBe(125)
  expect(after.grams - before.grams).toBe(900)
  expect(after.failed - before.failed).toBe(1)
  expect(after.spools - before.spools).toBe(1)
  await expect(
    workshopPanel(page).getByRole("link", {
      name: `${printerModel} : Buse e2e à changer, durée de vie dépassée`
    })
  ).toBeVisible()
})
