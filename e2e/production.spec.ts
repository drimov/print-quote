import { expect, test } from "@playwright/test"

import { createDraftQuote } from "./quotes"

// The security headers every response must send (.claude/rules/security.md).
function expectSecurityHeaders(headers: Record<string, string>) {
  const csp = headers["content-security-policy"] ?? ""
  expect(csp).toContain("frame-ancestors 'none'")
  const scriptSrc = csp
    .split(";")
    .map((directive) => directive.trim())
    .find((directive) => directive.startsWith("script-src "))
  expect(scriptSrc).toMatch(/'nonce-[^']+'/)
  expect(scriptSrc).not.toContain("'unsafe-inline'")
  const maxAge = /max-age=(\d+)/.exec(
    headers["strict-transport-security"] ?? ""
  )?.[1]
  expect(Number(maxAge)).toBeGreaterThanOrEqual(31_536_000)
  expect(headers["x-content-type-options"]).toBe("nosniff")
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin")
  expect(headers["permissions-policy"]).toContain("camera=()")
}

// Runs against `vp build` + `vp preview` (see the "production" project).
test("the design system page answers 404 in a production build", async ({
  request
}) => {
  const response = await request.get("/design-system")
  expect(response.status()).toBe(404)
})

test("a page and its server functions send the security headers, and the page hydrates under the CSP", async ({
  page
}) => {
  const cspErrors: string[] = []
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text()))
      cspErrors.push(message.text())
  })

  const response = await page.goto("/")
  expect(response).not.toBeNull()
  expectSecurityHeaders(response?.headers() ?? {})
  await page.waitForLoadState("networkidle")

  // A client-side navigation only happens once React has hydrated; its loader
  // calls a server function.
  const serverFn = page.waitForResponse((answer) =>
    answer.url().includes("/_serverFn/")
  )
  await page
    .getByRole("navigation", { name: "Navigation" })
    .getByRole("link", { name: "Clients" })
    .click()
  await expect(page).toHaveURL(/\/clients$/)
  expectSecurityHeaders((await serverFn).headers())

  expect(cspErrors).toEqual([])
})

// The PDF is rendered on the server by @react-pdf/renderer: its pdfkit fonts
// must reach the production bundle (`traceDeps` in vite.config.ts).
test("a quote's PDF downloads from a production build", async ({ page }) => {
  const number = await createDraftQuote(page, Date.now())

  const response = await page.request.get(`/quotes/${number}/pdf`)

  expect(response.status()).toBe(200)
  expect(response.headers()["content-type"]).toBe("application/pdf")
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-")
  expectSecurityHeaders(response.headers())
})
