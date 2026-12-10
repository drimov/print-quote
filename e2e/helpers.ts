import { readFileSync } from "node:fs"

import {
  expect,
  type APIRequestContext,
  type Page,
  type Request
} from "@playwright/test"

import { atRest } from "./test"

// Opens a page and waits until React has hydrated it: before that, a click or
// a typed value is lost.
// The page left first at rest: never in the middle of a reload.
export async function openPage(page: Page, path: string) {
  await atRest(page)
  await page.goto(path)
  await page.waitForLoadState("networkidle")
}

// Reloads the page, as a person checking what was saved, once at rest: the
// screen may still be reading its data again after the save's toast.
export async function reloadPage(page: Page) {
  await atRest(page)
  await page.reload()
}

// The summary column of a quote's page.
export const summary = (page: Page) => page.getByRole("complementary")

// A row of the sliced file's summary, found by its label.
export const summaryRow = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByText(label, { exact: true }) })

// The "Archives" section of a list page.
export const archives = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Archives" })
  })

// The sample OrcaSlicer G-code (2 copies of 11,34 g of PETG, 2 h 5 min 12 s)
// with a printer, a brand and a part of this run: "Core One <tag>",
// "Atelier<tag>", "piece-<tag>".
export function taggedGcode(tag: string) {
  return readFileSync("src/services/__tests__/fixtures/sample.gcode", "utf8")
    .replace(
      "; filament_vendor = Prusament",
      `; filament_vendor = Atelier${tag}`
    )
    .replace(
      "; printer_model = Voron 2.4 350",
      `; printer_model = Core One ${tag}`
    )
    .replaceAll("phone-stand.stl", `piece-${tag}.stl`)
}

// Adds a printer of this model, 1 600 € over 8 000 h, drawing 200 W.
export async function addPrinter(page: Page, model: string) {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const printerForm = page.getByRole("dialog")
  await printerForm.getByLabel("Modèle").fill(model)
  await printerForm.getByLabel("Prix d’achat", { exact: true }).fill("1 600")
  await printerForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await printerForm.getByLabel("Puissance moyenne").fill("200 W")
  await printerForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.").last()).toBeVisible()
  // The list read again shows it.
  await expect(
    page.getByRole("heading", { name: model, exact: true })
  ).toBeVisible()
}

// On the new quote form: creates a client of this company and chooses it.
export async function addClientFromQuoteForm(page: Page, company: string) {
  await page.getByRole("combobox", { name: "Client" }).click()
  await page.getByRole("option", { name: "Nouveau client…" }).click()
  const clientForm = page.getByRole("dialog", { name: "Nouveau client" })
  await clientForm.getByLabel("Société").fill(company)
  await clientForm.getByLabel("Email").fill("contact@example.fr")
  await clientForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(clientForm).toBeHidden()
}

// The quote's page once its loader is done: the URL changes before, and a
// navigation then would cut its loading.
export async function expectQuoteLoaded(page: Page, quoteNumber: string) {
  await expect(
    page.getByRole("heading", { level: 1, name: quoteNumber })
  ).toBeVisible()
}

// Creates a draft quote through the screens, with a printer, a spool, a part
// and a new client of this run (names ending with `tag`), for this subject;
// gives back its number and the client's name.
export async function createQuote(page: Page, tag: string, subject: string) {
  const printerModel = `Core One ${tag}`
  const partName = `piece-${tag}`
  const company = `Client ${tag}`
  const gcode = taggedGcode(tag)

  await addPrinter(page, printerModel)

  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `${partName}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(gcode)
  })
  await page.getByRole("button", { name: "Créer la bobine" }).click()
  const spoolForm = page.getByRole("dialog")
  await spoolForm.getByLabel("Nom de la couleur").fill("orange")
  await spoolForm.getByLabel("Prix d’achat", { exact: true }).fill("25")
  await spoolForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()
  await expect(summaryRow(page, "Imprimante")).toContainText(printerModel)

  await addClientFromQuoteForm(page, company)

  await page.getByLabel("Objet").fill(subject)
  await page.getByLabel("Marge réelle").fill("50 %")
  await page.getByLabel("Quantité").fill("2")
  await page.getByRole("button", { name: "Calculer le devis" }).click()
  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  const quoteNumber = new URL(page.url()).pathname.split("/").pop() ?? ""
  await expectQuoteLoaded(page, quoteNumber)
  return { quoteNumber, company }
}

// Replays the server function call a page just sent (captured with
// `page.waitForRequest`) as a multipart form carrying one file, to check what
// the server answers to a form the screen would not send.
export function replayUpload(
  request: APIRequestContext,
  call: Request,
  baseURL: string | undefined,
  file: { name: string; mimeType: string; buffer: Buffer }
) {
  return request.fetch(call.url(), {
    method: "POST",
    headers: {
      origin: new URL(baseURL ?? "").origin,
      "sec-fetch-site": "same-origin",
      "x-tsr-serverfn": "true"
    },
    multipart: { file }
  })
}
