import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// The clients table is shared by these tests (stories 11 and 12): they run one
// after the other, from the table emptied by the global setup. A second spec
// file would run in parallel and break the empty-table test.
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
  await reloadPage(page)
  await expect(row).toContainText("0,00 €")
})

// Story 12 · Modifier ou archiver un client

test("a client's record shows its contact, then its edited email", async ({
  page
}) => {
  await openPage(page, "/clients")
  await page.getByRole("button", { name: "Ajouter un client" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau client" })
  await form.getByLabel("Société").fill("Atelier Durand")
  await form.getByLabel("Nom du contact", { exact: true }).fill("Durand")
  await form.getByLabel("Prénom du contact").fill("Paul")
  await form.getByLabel("Email").fill("paul@atelier-durand.fr")
  await form.getByLabel("Adresse").fill("5 rue Mercière, 69002 Lyon")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(form).toBeHidden()

  await page.getByRole("link", { name: /Atelier Durand/ }).click()
  await expect(
    page.getByRole("heading", { name: "Atelier Durand" })
  ).toBeVisible()
  await expect(page.getByText("Paul Durand")).toBeVisible()
  await expect(page.getByText("paul@atelier-durand.fr")).toBeVisible()
  await expect(page.getByText("5 rue Mercière, 69002 Lyon")).toBeVisible()

  await page.getByRole("button", { name: "Modifier" }).click()
  const edit = page.getByRole("dialog", { name: "Modifier : Atelier Durand" })
  await edit.getByLabel("Email").fill("contact@atelier-durand.fr")
  await edit.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Client modifié.")).toBeVisible()
  await reloadPage(page)
  await expect(page.getByText("contact@atelier-durand.fr")).toBeVisible()
})

test("an archived client leaves the list for the archives, then comes back once restored", async ({
  page
}) => {
  await openPage(page, "/clients")
  await page.getByRole("link", { name: /Atelier Durand/ }).click()
  await page.getByRole("button", { name: "Archiver" }).click()

  await expect(
    page.getByText(
      "Atelier Durand archivé : masqué des listes, ses devis restent."
    )
  ).toBeVisible()
  await expect(page).toHaveURL(/\/clients$/)
  await openPage(page, "/clients")
  const row = page.getByRole("link", { name: /Atelier Durand/ })
  await expect(row).toBeHidden()

  await page.getByRole("button", { name: /^Archives/ }).click()
  const archives = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Archives" })
  })
  await expect(archives.getByText("Atelier Durand")).toBeVisible()
  await archives
    .locator("div")
    .filter({ hasText: "Atelier Durand" })
    .getByRole("button", { name: "Restaurer" })
    .click()

  await expect(page.getByText("Atelier Durand restauré.")).toBeVisible()
  await openPage(page, "/clients")
  await expect(row).toBeVisible()
})

test("the client sheet has no horizontal overflow, whatever the width", async ({
  page
}) => {
  await openPage(page, "/clients")
  await page.getByRole("button", { name: "Ajouter un client" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau client" })
  const long = "Établissements-Lefèvre-et-Associés-Réunis-".repeat(4)
  await form.getByLabel("Société").fill(long)
  await form
    .getByLabel("Email")
    .fill(`${"contact-tres-long-".repeat(5)}@example.fr`)
  await form
    .getByLabel("Adresse")
    .fill(`${"avenue-du-General-de-Gaulle-".repeat(5)}, 69002 Lyon`)
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(form).toBeHidden()
  await page.getByRole("link", { name: /Établissements-Lefèvre/ }).click()
  await expect(page.getByRole("button", { name: "Modifier" })).toBeVisible()

  for (const width of [360, 767, 768, 1023, 1024, 1279, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }))
    expect(scrollWidth, `at ${width}px`).toBeLessThanOrEqual(clientWidth)
  }
})
