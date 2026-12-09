import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { attachmentOf, findMail } from "./mailpit"
import { createDraftQuote } from "./quotes"

// The sender address is saved by the first test and the email sent by the
// next one: they run one after the other. Only the email of this run's
// subject is read from Mailpit.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const sender = `devis-${run}@atelier.test`
const client = "contact@garage-moreau.fr"

const headerGroup = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "En-tête du devis PDF" })
  })

test("the sender address is saved in the settings", async ({ page }) => {
  await openPage(page, "/settings")
  await headerGroup(page).getByLabel("Email d’envoi").fill(sender)
  await headerGroup(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("En-tête enregistré.")).toBeVisible()
})

test("a draft's email, prefilled then edited, leaves from the sender address with its PDF, and the quote is sent", async ({
  page,
  request
}) => {
  const quoteNumber = await createDraftQuote(page, run)
  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Envoyer au client" })
    .click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByLabel("À")).toHaveValue(client)
  await expect(dialog.getByLabel("Objet")).toHaveValue(
    new RegExp(`^Devis ${quoteNumber} : support-${run}$`)
  )
  await expect(dialog.getByLabel("Message")).toHaveValue(
    new RegExp(`Vous trouverez ci-joint notre devis pour support-${run}\\.`)
  )

  const subject = `Votre devis ${quoteNumber} (${run})`
  await dialog.getByLabel("Objet").fill(subject)
  await dialog.getByLabel("Message").fill(`Bonjour,\n\nVotre devis ${run}.`)
  await dialog.getByRole("button", { name: "Envoyer" }).click()

  await expect(page.getByText(`Devis envoyé à ${client}.`)).toBeVisible()
  await expect(dialog).toBeHidden()
  const header = page.locator("header").filter({ hasText: quoteNumber })
  await expect(header.getByText("Envoyé", { exact: true })).toBeVisible()
  await page.reload()
  await expect(header.getByText("Envoyé", { exact: true })).toBeVisible()

  const mail = await findMail(request, subject)
  expect(mail.From.Address).toBe(sender)
  expect(mail.To.map((to) => to.Address)).toEqual([client])
  const [attachment, ...others] = mail.Attachments
  expect(others).toEqual([])
  expect(attachment).toMatchObject({
    FileName: `${quoteNumber}.pdf`,
    ContentType: "application/pdf"
  })
  const pdf = await attachmentOf(request, mail, attachment?.PartID ?? "")
  expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-")
})
