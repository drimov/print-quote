import type { Page } from "@playwright/test"

import { openPage } from "./helpers"
import { expect, test } from "./test"

// One spools table for the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

const name = "PETG Elegoo rouge"
const card = (page: Page) => page.locator("article").filter({ hasText: name })

async function openWeighing(page: Page) {
  await card(page).getByRole("button", { name: "Peser" }).click()
  return page.getByRole("dialog")
}

test("a first weighing asks the empty spool weight and sets the remaining weight", async ({
  page
}) => {
  await openPage(page, "/spools")
  await page.getByRole("button", { name: "Ajouter une bobine" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Matériau", { exact: true }).fill("PETG")
  await form.getByLabel("Marque", { exact: true }).fill("Elegoo")
  await form.getByLabel("Prix d’achat", { exact: true }).fill("21,99")
  await form.getByRole("button", { name: "Rouge" }).click()
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()

  const dialog = await openWeighing(page)
  await expect(dialog.getByLabel("Poids de la bobine vide")).toHaveValue("")
  await dialog.getByLabel("Poids pesé (bobine comprise)").fill("620 g")
  await dialog.getByLabel("Poids de la bobine vide").fill("210 g")
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(
    page.getByText("Stock recalé : poids pesé moins poids à vide.")
  ).toBeVisible()
  await expect(card(page).getByText("410 g restants")).toBeVisible()
})

test("the next weighing offers the last empty spool weight and flags a spool under its threshold", async ({
  page
}) => {
  await openPage(page, "/spools")
  let dialog = await openWeighing(page)
  await expect(dialog.getByLabel("Poids de la bobine vide")).toHaveValue(
    "210 g"
  )
  await dialog.getByLabel("Poids pesé (bobine comprise)").fill("300 g")
  await dialog.getByLabel("Poids de la bobine vide").fill("200 g")
  await dialog.getByRole("button", { name: "Enregistrer" }).click()

  await expect(card(page).getByText("100 g restants")).toBeVisible()
  await expect(card(page).getByText("à racheter")).toBeAttached()

  await openPage(page, "/spools")
  dialog = await openWeighing(page)
  await expect(dialog.getByLabel("Poids de la bobine vide")).toHaveValue(
    "200 g"
  )
})
