import { expect, test } from "@playwright/test"

import { createDraftQuote } from "./quotes"

// Runs against `vp build` + `vp preview` (see the "production" project).
test("the design system page answers 404 in a production build", async ({
  request
}) => {
  const response = await request.get("/design-system")
  expect(response.status()).toBe(404)
})

// The PDF is rendered on the server by @react-pdf/renderer: its pdfkit fonts
// must reach the production bundle (`traceDeps` in vite.config.ts).
test("a quote's PDF downloads from a production build", async ({ page }) => {
  const number = await createDraftQuote(page, Date.now())

  const response = await page.request.get(`/quotes/${number}/pdf`)

  expect(response.status()).toBe(200)
  expect(response.headers()["content-type"]).toBe("application/pdf")
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-")
})
