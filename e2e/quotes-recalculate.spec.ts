import type { Page } from "@playwright/test"

import { openPage, reloadPage } from "./helpers"
import { centsOf, createDraftQuote } from "./quotes"
import { expect, test } from "./test"

// One draft, recalculated step by step: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const run = Date.now() * 10 + 1
let quoteNumber = ""
let totalBefore = 0

const laborGroup = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Taux de main-d’œuvre par étape" })
  })

const laborSteps = [
  "Design et réparation",
  "Préparation dans le slicer",
  "Lancement",
  "Retrait et supports",
  "Finition",
  "Contrôle qualité"
]

// "12,34 €"
const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")}`

// Raises the slicer's rate by 10 €/h, whatever it was: the draft's labor
// changes, so does its price. A rate never saved is given 30 €/h first.
async function raiseSlicerRate(page: Page) {
  await openPage(page, "/settings")
  const group = laborGroup(page)
  for (const step of laborSteps) {
    const field = group.getByLabel(step, { exact: true })
    if ((await field.inputValue()) === "") await field.fill("30")
  }
  const slicer = group.getByLabel("Préparation dans le slicer", {
    exact: true
  })
  await slicer.fill(euros(centsOf(await slicer.inputValue()) + 1000))
  await group.getByRole("button", { name: "Enregistrer" }).click()
  await expect(
    page.getByText("Taux de main-d’œuvre enregistrés.")
  ).toBeVisible()
}

const total = async (page: Page) =>
  centsOf(
    (await page
      .getByRole("complementary")
      .getByText("Total HT")
      .locator("xpath=following-sibling::p")
      .textContent()) ?? ""
  )

const notice = (page: Page) =>
  page.getByText("Réglages modifiés depuis le calcul de ce brouillon.")

test("a draft warns once a setting changed, and keeps its prices", async ({
  page
}) => {
  quoteNumber = await createDraftQuote(page, run)
  totalBefore = await total(page)
  await expect(notice(page)).toBeHidden()

  await raiseSlicerRate(page)
  await openPage(page, `/quotes/${quoteNumber}`)

  await expect(notice(page)).toBeVisible()
  await expect(page.getByRole("button", { name: "Recalculer" })).toBeVisible()
  expect(await total(page)).toBe(totalBefore)
  await reloadPage(page)
  await expect(notice(page)).toBeVisible()
  expect(await total(page)).toBe(totalBefore)
})

test("on a phone, the summary bar keeps the warning while scrolling", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, `/quotes/${quoteNumber}`)

  await page.mouse.wheel(0, 5000)

  const bar = page.getByRole("region", { name: "Résumé du devis" })
  await expect(bar).toBeInViewport()
  await expect(
    bar.getByLabel(/Réglages modifiés depuis le calcul : à recalculer\./)
  ).toBeInViewport()
})

test("« Recalculer » takes the settings of the moment", async ({ page }) => {
  await openPage(page, `/quotes/${quoteNumber}`)

  await page.getByRole("button", { name: "Recalculer" }).click()

  await expect(
    page.getByText("Brouillon recalculé avec les réglages actuels.")
  ).toBeVisible()
  await expect.poll(() => total(page)).toBeGreaterThan(totalBefore)
})
