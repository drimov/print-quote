import type { Page } from "@playwright/test"

import { createQuote, openPage, summaryRow, taggedGcode } from "./helpers"
import { expect, test } from "./test"

// Story 23 · Chiffrer un produit du catalogue dans un devis. The product, its
// printer, spool and client are names of this run; the tests run one after
// the other on the product the first one adds. The exact amounts are proved
// by the unit tests: here a quote is compared with itself.
test.describe.configure({ mode: "serial" })

const tag = `cat${Date.now()}`
const productName = `Silencieux ${tag}`
// A product of this run that stays in the catalog.
const keptName = `Canon ${tag}`

// The client created by the first test, and the first quote of the product.
let company = ""
let quoteNumber = ""
let firstQuote: string[] = []

const productCard = (page: Page) =>
  page.locator("article").filter({
    has: page.getByRole("heading", { name: productName, exact: true })
  })

const laborRegion = (page: Page) =>
  page.getByRole("region", { name: "Main-d’œuvre, par étape" })

const piece = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`× ${productName}`) })

// What the quote shows of its product line: the piece, its cost price and its
// labor.
async function shownLine(page: Page) {
  return [
    (await piece(page).textContent()) ?? "",
    (await page
      .getByRole("table")
      .filter({ hasText: "Détail du coût de revient" })
      .textContent()) ?? "",
    (await laborRegion(page).textContent()) ?? ""
  ]
}

// Adds a product of the catalog on the G-code of this run.
async function addProduct(page: Page, name: string) {
  await openPage(page, "/products")
  await page.getByRole("button", { name: "Ajouter un produit" }).click()
  const form = page.getByRole("dialog", { name: "Nouveau produit" })
  await form.getByLabel("Nom", { exact: true }).fill(name)
  await form.getByLabel("G-code du plateau").setInputFiles({
    name: `piece-${tag}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(taggedGcode(tag))
  })
  await expect(form.getByText(`piece-${tag}.gcode`)).toBeVisible()
  await form.getByLabel("Marge réelle").fill("40 %")
  await form.getByLabel("Finition (par pièce), minutes").fill("12 min")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Produit ajouté.").last()).toBeVisible()
  await expect(form).toBeHidden()
}

// Opens the products to choose from on a new quote.
async function openProductChoice(page: Page) {
  await openPage(page, "/quotes/new")
  await page.getByRole("button", { name: "Un produit du catalogue" }).click()
  await page.getByRole("combobox", { name: "Produit" }).click()
}

// Calculates a quote of 2 pieces of the product for the client of this run;
// gives back its number.
async function quoteProduct(page: Page) {
  await openProductChoice(page)
  await page.getByRole("option", { name: productName, exact: true }).click()
  await expect(summaryRow(page, "Bobine")).toContainText(
    `PETG Atelier${tag} orange`
  )
  await expect(summaryRow(page, "Imprimante")).toContainText(`Core One ${tag}`)
  await expect(page.getByLabel("Objet")).toHaveValue(productName)
  await page.getByRole("combobox", { name: "Client" }).click()
  await page.getByRole("option", { name: company, exact: true }).click()
  await page.getByLabel("Quantité").fill("2")
  await page.getByRole("button", { name: "Calculer le devis" }).click()
  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  return new URL(page.url()).pathname.split("/").pop() ?? ""
}

test("a product of the catalog is quoted with its G-code, minutes and real margin, its minutes shown without being typed", async ({
  page
}) => {
  // A printer, a spool and a client of this run, through a one-off quote.
  ;({ company } = await createQuote(page, tag, `Préparation ${tag}`))

  await addProduct(page, productName)
  await addProduct(page, keptName)

  quoteNumber = await quoteProduct(page)

  // Opened again from the server.
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(
    page.getByText("Brouillon", { exact: true }).first()
  ).toBeVisible()
  await expect(piece(page)).toContainText("Produit du catalogue")
  await expect(piece(page)).toContainText("Marge réelle 40 %")
  // 12 min on each of the 2 pieces.
  await expect(laborRegion(page)).toContainText("Finition")
  await expect(laborRegion(page)).toContainText("24 min à")
  await expect(laborRegion(page)).toContainText(
    "Minutes du produit, à modifier dans Produits."
  )
  await expect(laborRegion(page).getByRole("textbox")).toHaveCount(0)
  firstQuote = await shownLine(page)
})

test("an edited product gives its new minutes to a new quote, the first one unchanged", async ({
  page
}) => {
  await openPage(page, "/products")
  await productCard(page).getByRole("button", { name: "Modifier" }).click()
  const form = page.getByRole("dialog", { name: `Modifier : ${productName}` })
  await form.getByLabel("Marge réelle").fill("30 %")
  await form.getByLabel("Finition (par pièce), minutes").fill("20 min")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(
    page
      .getByText(
        "Produit modifié : les prochains devis reprennent ses nouvelles valeurs."
      )
      .last()
  ).toBeVisible()

  const nextQuote = await quoteProduct(page)
  expect(nextQuote).not.toBe(quoteNumber)
  await expect(piece(page)).toContainText("Marge réelle 30 %")
  // 20 min on each of the 2 pieces.
  await expect(laborRegion(page)).toContainText("40 min à")

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(piece(page)).toContainText("Marge réelle 40 %")
  expect(await shownLine(page)).toEqual(firstQuote)
})

test("an archived product leaves its quote unchanged and is no longer offered", async ({
  page
}) => {
  await openPage(page, "/products")
  await productCard(page).getByRole("button", { name: "Archiver" }).click()
  await expect(
    page.getByText(`${productName} archivé`, { exact: false }).last()
  ).toBeVisible()

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(piece(page)).toContainText("Produit du catalogue")
  expect(await shownLine(page)).toEqual(firstQuote)

  await openProductChoice(page)
  await expect(
    page.getByRole("option", { name: keptName, exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("option", { name: productName, exact: true })
  ).toHaveCount(0)
})
