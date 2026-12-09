import { expect, test } from "@playwright/test"

import { openPage } from "./helpers"

// The clients table is shared by these tests: they run one after the other,
// from the empty table emptied by the global setup.
test.describe.configure({ mode: "serial" })

test("with no client, the page invites to add one", async ({ page }) => {
  await openPage(page, "/clients")

  await expect(
    page.getByText(
      "Aucun client. Un client se crée aussi depuis un nouveau devis."
    )
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Ajouter un client" })
  ).toBeVisible()
})

test("a saved client appears in the list", async ({ page }) => {
  await openPage(page, "/clients")
  await page.getByRole("button", { name: "Ajouter un client" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau client" })
  await form.getByLabel("Société").fill("Garage Moreau")
  await form.getByLabel("Email").fill("contact@garage-moreau.fr")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Client ajouté.")).toBeVisible()
  await expect(form).toBeHidden()
  const row = page.getByRole("link", { name: /Garage Moreau/ })
  await expect(row).toBeVisible()
  await page.reload()
  await expect(row).toContainText("0,00 €")
})
