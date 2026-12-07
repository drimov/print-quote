import { expect, test } from "@playwright/test"

// Runs against `vp build` + `vp preview` (see the "production" project).
test("the design system page answers 404 in a production build", async ({
  request
}) => {
  const response = await request.get("/design-system")
  expect(response.status()).toBe(404)
})
