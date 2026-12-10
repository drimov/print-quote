import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import { expect, test } from "./test"

// One spools table for the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const name = "PLA Geeetech vert"
const card = (page: Page) => page.locator("article").filter({ hasText: name })

test("editing a spool's price recalculates its price per kg", async ({
  page
}) => {
  await openPage(page, "/spools")
  await page.getByRole("button", { name: "Ajouter une bobine" }).click()
  let form = page.getByRole("dialog")
  await form.getByLabel("Matériau", { exact: true }).fill("PLA")
  await form.getByLabel("Marque", { exact: true }).fill("Geeetech")
  await form.getByLabel("Prix d’achat", { exact: true }).fill("19,99")
  await form.getByRole("button", { name: "Vert" }).click()
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()
  await expect(card(page).getByText("19,99 € le kg")).toBeVisible()

  await card(page).getByRole("button", { name: "Modifier" }).click()
  form = page.getByRole("dialog")
  await expect(form.getByText(`Modifier : ${name}`)).toBeVisible()
  await form.getByLabel("Prix d’achat", { exact: true }).fill("24,50")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Bobine modifiée.")).toBeVisible()
  await expect(card(page).getByText("24,50 € le kg")).toBeVisible()
})

test("an archived spool leaves the stock, shows in the archives, and comes back once restored", async ({
  page
}) => {
  await openPage(page, "/spools")
  await card(page).getByRole("button", { name: "Archiver" }).click()
  await expect(
    page.getByText(`${name} archivée : elle reste dans Archives`)
  ).toBeVisible()
  await expect(card(page)).toHaveCount(0)

  await page.getByRole("button", { name: /^Archives/ }).click()
  const archives = page.locator("section").filter({ hasText: "Archives" })
  const row = archives.locator("div").filter({ hasText: name })
  await expect(row.getByText(/archivée le/)).toBeVisible()
  await row.getByRole("button", { name: "Restaurer" }).click()

  await expect(page.getByText(`${name} restaurée.`)).toBeVisible()
  await expect(card(page).getByText("24,50 € le kg")).toBeVisible()
})
