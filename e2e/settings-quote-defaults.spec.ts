import type { Page } from "@playwright/test"

import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// One settings row for the whole app: these tests run one after the other.
// The currency is left to the euro: the other specs, run in parallel, expect it.
test.describe.configure({ mode: "serial" })

const group = (page: Page, title: string) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: title })
  })

test("the euro and Europe/Paris are chosen before any choice", async ({
  page
}) => {
  await openPage(page, "/settings")
  const panel = group(page, "Devise et fuseau horaire")
  await expect(panel.getByLabel("Devise")).toContainText("Euro (€)")
  await expect(panel.getByLabel("Fuseau horaire")).toContainText("Europe/Paris")
  // The whole list of time zones, not a short sample.
  await panel.getByLabel("Fuseau horaire").click()
  await expect(
    page.getByRole("option", { name: "Pacific/Auckland" })
  ).toBeVisible()
})

test("the time zone chosen is kept once saved", async ({ page }) => {
  await openPage(page, "/settings")
  const panel = group(page, "Devise et fuseau horaire")
  await panel.getByLabel("Fuseau horaire").click()
  await page.getByRole("option", { name: "America/Toronto" }).click()
  await panel.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    page.getByText("Devise et fuseau horaire enregistrés.")
  ).toBeVisible()
  await reloadPage(page)
  await expect(
    group(page, "Devise et fuseau horaire").getByLabel("Fuseau horaire")
  ).toContainText("America/Toronto")
})

test("the validity of a new quote is kept once saved, and refused beyond 365 days", async ({
  page
}) => {
  await openPage(page, "/settings")
  const panel = group(page, "Par défaut sur un nouveau devis")
  await panel.getByLabel("Prix minimum").fill("15")
  await panel.getByLabel("Acompte").fill("30")
  await panel.getByLabel("Délai de réalisation").fill("10")
  await panel.getByLabel("Validité").fill("366")
  await panel.getByRole("button", { name: "Enregistrer" }).click()
  await expect(
    panel.getByText("La validité va de 1 à 365 jours.")
  ).toBeVisible()

  await panel.getByLabel("Validité").fill("45")
  await panel.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Valeurs par défaut enregistrées.")).toBeVisible()
  await reloadPage(page)
  await expect(
    group(page, "Par défaut sur un nouveau devis").getByLabel("Validité")
  ).toHaveValue("45 jours")
})
