import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote } from "./quotes"

// One settings row for the whole app: the logo is uploaded, previewed, then
// removed, one test after the other, so the other specs find no logo.
test.describe.configure({ mode: "serial" })

// A real 1 × 1 PNG.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
)
const pngDataUrl = `data:image/png;base64,${png.toString("base64")}`

const header = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "En-tête du devis PDF" })
  })

test("the logo uploaded in the settings shows in the PDF preview of a quote", async ({
  page
}) => {
  await openPage(page, "/settings")
  await header(page)
    .getByLabel("Logo")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png })
  await expect(page.getByText("Logo enregistré.")).toBeVisible()
  await expect(header(page).getByRole("img", { name: "Logo" })).toHaveAttribute(
    "src",
    pngDataUrl
  )

  const quoteNumber = await createDraftQuote(page, Date.now())
  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Aperçu du PDF" })
    .click()
  await expect(
    page.getByRole("dialog").getByRole("article").getByRole("img", {
      name: "Logo"
    })
  ).toHaveAttribute("src", pngDataUrl)
})

test("an SVG is refused, then the logo is removed", async ({ page }) => {
  await openPage(page, "/settings")
  await header(page)
    .getByLabel("Logo")
    .setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    })
  await expect(
    page.getByText(
      "Ce fichier n’est ni un PNG ni un JPEG : choisissez un logo PNG ou JPEG."
    )
  ).toBeVisible()

  await header(page).getByRole("button", { name: "Retirer le logo" }).click()
  await expect(page.getByText("Logo retiré.")).toBeVisible()
  await expect(header(page).getByText("Aucun logo.")).toBeVisible()
})

// A logo form well over 1 Mo is refused from its announced size, before the
// server reads it into memory (issue #227); a small one is read.
test("a logo form well over 1 Mo is refused before it is read", async ({
  page,
  request,
  baseURL
}) => {
  await openPage(page, "/settings")
  const captured = page.waitForRequest((call) =>
    call.url().includes("/_serverFn/")
  )
  // An SVG: refused by the server, nothing saved.
  await header(page)
    .getByLabel("Logo")
    .setInputFiles({
      name: "logo.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    })
  const call = await captured
  const replay = (size: number) =>
    request.fetch(call.url(), {
      method: "POST",
      headers: {
        origin: new URL(baseURL ?? "").origin,
        "sec-fetch-site": "same-origin",
        "x-tsr-serverfn": "true"
      },
      multipart: {
        file: {
          name: "logo.png",
          mimeType: "image/png",
          buffer: Buffer.alloc(size)
        }
      }
    })

  expect((await replay(2 * 1024 * 1024)).status()).toBe(413)
  expect((await replay(1024)).status()).toBe(200)
})
