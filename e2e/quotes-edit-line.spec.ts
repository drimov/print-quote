import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { centsOf, createDraftQuote } from "./quotes"

// The quote is created by the first test and edited by the next ones: they
// run one after the other. Its amounts depend on the settings other specs
// change in parallel: only amounts of this quote are compared.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const otherSpool = `PETG Atelier${run} noir`
const otherPrinter = `Bambu ${run}`
const otherClient = `Boutique Tactical ${run}`
let quoteNumber = ""

const piece = (page: Page) => page.getByRole("region", { name: /support-/ })
const labor = (page: Page) =>
  page.getByRole("region", { name: "Main-d’œuvre, par étape" })
const details = (page: Page) =>
  page.getByRole("region", { name: "Client et objet du devis" })
const adjustments = (page: Page) =>
  page.getByRole("region", { name: "Ajustements du devis" })
// The sale price of the piece, under its label.
const salePrice = async (page: Page) =>
  centsOf(
    (await piece(page)
      .locator("dl > div")
      .filter({ has: page.getByText("Prix de vente HT", { exact: true }) })
      .locator("dd")
      .textContent()) ?? ""
  )
const costRow = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByText(label, { exact: true }) })
const cost = async (page: Page, label: string) =>
  centsOf((await costRow(page, label).locator("td").last().textContent()) ?? "")

// The time spent on the quote, in minutes: print time + labor, whatever the
// labor rates of the settings ("8 h 05" → 485).
const timeSpent = async (page: Page) => {
  const text =
    (await page
      .getByRole("complementary")
      .locator("dl > div")
      .filter({ has: page.getByText("Temps passé", { exact: true }) })
      .locator("dd")
      .textContent()) ?? ""
  const match = /^([\d\s]+) h(?: (\d{2}))?$/u.exec(text.trim())
  if (!match?.[1]) throw new Error(`Unreadable time spent: ${text}`)
  return Number(match[1].replace(/\s/gu, "")) * 60 + Number(match[2] ?? 0)
}

async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
  await expect(page.getByRole("combobox", { name: label })).toContainText(
    option
  )
}

test("another spool, another printer and other costs recalculate the cost price and the price of the line", async ({
  page
}) => {
  quoteNumber = await createDraftQuote(page, run)

  // A spool of the same reference at twice the price, a printer drawing
  // twice the power.
  await openPage(page, "/spools")
  await page.getByRole("button", { name: "Ajouter une bobine" }).click()
  const spoolForm = page.getByRole("dialog")
  await spoolForm.getByLabel("Matériau", { exact: true }).fill("PETG")
  await spoolForm.getByLabel("Marque", { exact: true }).fill(`Atelier${run}`)
  await spoolForm.getByLabel("Choisir une autre couleur").fill("#2b2b33")
  // #2b2b33 is the palette's "Noir": its name, "noir", comes with it.
  await spoolForm.getByLabel("Prix d’achat", { exact: true }).fill("50")
  await spoolForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()

  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const printerForm = page.getByRole("dialog")
  await printerForm.getByLabel("Modèle").fill(otherPrinter)
  await printerForm.getByLabel("Prix d’achat", { exact: true }).fill("1 600")
  await printerForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await printerForm.getByLabel("Puissance moyenne").fill("400 W")
  await printerForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.").last()).toBeVisible()

  await openPage(page, `/quotes/${quoteNumber}`)
  const firstPrice = await salePrice(page)
  const firstFilament = await cost(page, "Filament")

  await choose(page, "Bobine", otherSpool)
  await piece(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Pièce enregistrée.").last()).toBeVisible()
  await expect.poll(() => cost(page, "Filament")).toBeGreaterThan(firstFilament)
  const spoolPrice = await salePrice(page)
  expect(spoolPrice).toBeGreaterThan(firstPrice)

  // Saved on the server: still there once the page is opened again.
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(page.getByRole("combobox", { name: "Bobine" })).toContainText(
    otherSpool
  )
  const firstElectricity = await cost(page, "Électricité")
  await choose(page, "Imprimante", otherPrinter)
  await piece(page).getByLabel("Autres coûts").fill("12,50 €")
  await piece(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Pièce enregistrée.").last()).toBeVisible()
  await expect(costRow(page, "Autres coûts")).toContainText("12,50 €")
  expect(await cost(page, "Électricité")).toBeGreaterThanOrEqual(
    firstElectricity
  )
  expect(await salePrice(page)).toBeGreaterThan(spoolPrice)

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(
    page.getByRole("combobox", { name: "Imprimante" })
  ).toContainText(otherPrinter)
  await expect(piece(page).getByLabel("Autres coûts")).toHaveValue("12,50 €")
})

test("new labor minutes of the one-off part are counted; negative or non-whole minutes are refused", async ({
  page
}) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, `/quotes/${quoteNumber}`)
  // The labor rates may be 0 on a fresh database: the minutes are checked
  // through the time spent, which does not depend on them.
  const firstTime = await timeSpent(page)

  await labor(page)
    .getByLabel("Design et réparation", { exact: true })
    .fill("30 min")
  await labor(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Minutes enregistrées.").last()).toBeVisible()
  // 30 min of design, once for the batch.
  await expect.poll(() => timeSpent(page)).toBe(firstTime + 30)

  await labor(page).getByLabel("Lancement", { exact: true }).fill("-5 min")
  await labor(page).getByLabel("Finition", { exact: true }).fill("2,5")
  await labor(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(
    page.getByText("Les minutes valent 0 ou plus, en nombre entier.")
  ).toBeVisible()
  await expect(
    page.getByText("Nombre de minutes invalide, par exemple 10 min.")
  ).toBeVisible()

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(
    labor(page).getByLabel("Design et réparation", { exact: true })
  ).toHaveValue("30 min")
  await expect(
    labor(page).getByLabel("Lancement", { exact: true })
  ).toHaveValue("5 min")
  expect(await timeSpent(page)).toBe(firstTime + 30)
})

test("another client, subject and validity update the quote", async ({
  page
}) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, "/clients")
  await page.getByRole("button", { name: "Ajouter un client" }).click()
  const clientForm = page.getByRole("dialog", { name: "Nouveau client" })
  await clientForm.getByLabel("Société").fill(otherClient)
  await clientForm.getByLabel("Email").fill("commandes@tactical-lyon.fr")
  await clientForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(clientForm).toBeHidden()

  await openPage(page, `/quotes/${quoteNumber}`)
  // "Client, objet. Émis le …, valable jusqu’au …."
  const header = page.getByText(/Émis le/)
  await choose(page, "Client", otherClient)
  await details(page).getByLabel("Objet").fill(`Pièces de rechange ${run}`)
  await details(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Devis enregistré.").last()).toBeVisible()
  await expect(header).toContainText(
    `${otherClient}, Pièces de rechange ${run}.`
  )
  const firstValidity = (await header.textContent()) ?? ""
  // A validity other than the one taken from the settings, which other specs
  // change in parallel.
  const validity =
    (await adjustments(page).getByLabel("Validité").inputValue()) === "45 jours"
      ? "46 jours"
      : "45 jours"

  await adjustments(page).getByLabel("Validité").fill(validity)
  await adjustments(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Ajustements enregistrés.").last()).toBeVisible()
  await expect(header).not.toHaveText(firstValidity)

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(adjustments(page).getByLabel("Validité")).toHaveValue(validity)
  await expect(page.getByRole("combobox", { name: "Client" })).toContainText(
    otherClient
  )
  await expect(details(page).getByLabel("Objet")).toHaveValue(
    `Pièces de rechange ${run}`
  )
})
