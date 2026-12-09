import { readFileSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

import { openPage, summaryRow } from "./helpers"

// The printers table is shared by the whole app: these tests run one after the
// other, the first one before the G-code's printer is added.
test.describe.configure({ mode: "serial" })

// A small OrcaSlicer G-code: PETG Prusament, 2 copies of phone-stand.stl, Voron 2.4 350.
const sample = "src/services/__tests__/fixtures/sample.gcode"

async function importSample(page: Page) {
  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles(sample)
  await expect(page.getByText("sample.gcode")).toBeVisible()
}

test("an imported G-code shows its values, and its printer to choose when its model is unknown", async ({
  page
}) => {
  await importSample(page)

  await expect(page.getByText("OrcaSlicer 2.4.2, miniature lue")).toBeVisible()
  await expect(
    page.getByRole("img", { name: "Miniature de sample.gcode" })
  ).toBeVisible()
  await expect(summaryRow(page, "Filament")).toContainText("11,34 g · PETG")
  await expect(summaryRow(page, "Temps d’impression")).toContainText(
    "2 h 5 min 12 s"
  )
  await expect(summaryRow(page, "Pièces sur le plateau")).toContainText("2")
  await expect(summaryRow(page, "Supports")).toContainText(
    "Oui, arborescents (auto)"
  )
  await expect(summaryRow(page, "Réglages d’impression")).toContainText(
    "0,20 mm · 25 % · 4 parois"
  )
  await expect(page.getByLabel("Désignation")).toHaveValue("phone-stand")
  await expect(
    page.getByText(
      "Modèle du G-code : Voron 2.4 350, non reconnu. Choisissez l’imprimante."
    )
  ).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Imprimante" })).toBeVisible()
})

test("once its printer is added, the G-code's printer is recognized by its model", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const form = page.getByRole("dialog")
  await form.getByLabel("Modèle").fill("Voron 2.4 350")
  await form.getByLabel("Prix d’achat", { exact: true }).fill("1 650")
  await form.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await form.getByLabel("Puissance moyenne").fill("180 W")
  await form.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.")).toBeVisible()

  await importSample(page)

  await expect(summaryRow(page, "Imprimante")).toContainText("Voron 2.4 350")
  await expect(page.getByRole("combobox", { name: "Imprimante" })).toHaveCount(
    0
  )
})

test("a G-code form well over 50 Mo is refused before it is read", async ({
  page,
  request,
  baseURL
}) => {
  const captured = page.waitForRequest((call) =>
    call.url().includes("/_serverFn/")
  )
  await importSample(page)
  const call = await captured
  const replay = (buffer: Buffer) =>
    request.fetch(call.url(), {
      method: "POST",
      headers: {
        origin: new URL(baseURL ?? "").origin,
        "sec-fetch-site": "same-origin",
        "x-tsr-serverfn": "true"
      },
      multipart: {
        file: { name: "big.gcode", mimeType: "text/plain", buffer }
      }
    })

  expect((await replay(Buffer.alloc(52 * 1024 * 1024))).status()).toBe(413)
  expect((await replay(readFileSync(sample))).status()).toBe(200)
})
