import { openPage, reloadPage } from "./helpers"
import { expect, test } from "./test"

// The printers table is shared by the whole app: these tests run one after the other.
test.describe.configure({ mode: "serial" })

test("an added printer shows in the list with its hourly depreciation", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Modèle").fill("Voron 2.4 350 e2e")
  await form.getByLabel("Prix d’achat").fill("1 650")
  await form.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await form.getByLabel("Puissance moyenne").fill("180 W")
  await form.getByLabel("Améliorations").fill("250")
  await form.getByLabel("Valeur de revente").fill("400")
  await form.getByLabel("Préchauffage").fill("10 min")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Imprimante ajoutée.")).toBeVisible()
  await reloadPage(page)
  const card = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Voron 2.4 350 e2e" })
  })
  await expect(card.getByText("amortissement 0,19 €/h")).toBeVisible()
  await expect(card.getByLabel("Prix d’achat")).toHaveValue("1 650,00 €")
})
