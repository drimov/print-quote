import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  electricityExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { resetPrintsFake } from "@/data/prints.repository.fake"
import {
  fakeQuoteRows,
  getSentLogo,
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import {
  resetSettingsFake,
  saveCompanyLogo as writeCompanyLogo
} from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import {
  afterFakeMailSent,
  disabledFakeMailerLayer,
  failFakeMails,
  fakeMailerLayer,
  fakeSentMails,
  resetMailerFake
} from "@/lib/mailer.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  corruptPngLogoBytes,
  logoFile,
  pngLogoBytes
} from "@/services/__tests__/logo-fixtures"
import {
  emailEnabled,
  markQuoteSent,
  sendQuote
} from "@/services/quote-email.service"
import { getQuotePage } from "@/services/quote-page.service"
import { createQuote, getQuote } from "@/services/quotes.service"
import { saveCompanyLogo } from "@/services/settings.service"

vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/prints.repository",
  () => import("@/data/prints.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import {
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

// Read on 12 December 2026, before the end of validity of the quotes sent
// here: they stay sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

const number = "D-20261209-01"
const email = {
  subject: "Devis D-20261209-01 : Supports de téléphone",
  message: "Bonjour,\n\nVous trouverez ci-joint notre devis."
}
// The moment the email leaves, frozen.
const sentAt = Date.parse("2026-12-10T08:30:00Z")

// Sends the quote with the fake mailer, at the frozen moment: its result as
// the server function gives it back.
const send = (quoteNumber = number, fields = email) =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(sentAt)
      return yield* sendQuote(quoteNumber, fields)
    }).pipe(Effect.provide([fakeMailerLayer, TestClock.layer()]))
  )

// Marks the quote sent without email, at the frozen moment, with the email
// disabled unless another mailer is given.
const markSent = (quoteNumber = number, mailer = disabledFakeMailerLayer) =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(sentAt)
      return yield* markQuoteSent(quoteNumber)
    }).pipe(Effect.provide([mailer, TestClock.layer()]))
  )

// Sends or marks sent the quote on a day past its end of validity.
const afterValidity = Date.parse("2027-03-01T08:30:00Z")
const sendLate = () =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(afterValidity)
      return yield* sendQuote(number, email)
    }).pipe(Effect.provide([fakeMailerLayer, TestClock.layer()]))
  )
const markSentLate = () =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(afterValidity)
      return yield* markQuoteSent(number)
    }).pipe(Effect.provide([disabledFakeMailerLayer, TestClock.layer()]))
  )

const status = async () => (await run(getQuote(number)))?.status

const settings = (senderEmail: string | null) => ({
  ...laborRatesExample,
  ...electricityExample,
  ...fixedCostsExample,
  ...quoteDefaultsExample,
  ...quoteHeaderExample,
  senderEmail,
  currency: "EUR",
  timeZone: "Europe/Paris"
})

// A draft of 10 phone stands for Garage Moreau, created on 9 December 2026,
// with the header of the prototype in the settings.
beforeEach(async () => {
  resetMailerFake()
  resetPrintsFake()
  resetQuotesFake()
  resetSettingsFake(settings(quoteHeaderExample.senderEmail))
  resetPrintersFake(
    [
      {
        model: "Voron 2.4 350",
        purchasePriceCents: 160000,
        upgradesCents: 0,
        resaleValueCents: 0,
        lifetimeMinutes: 8000 * 60,
        powerWatts: 200,
        preheatMinutes: 0
      }
    ],
    []
  )
  resetSpoolsFake([
    {
      id: 1,
      material: "PETG",
      brand: "Prusament",
      colorName: "orange",
      color: "#f2701d",
      netWeightGrams: 1000,
      purchasePriceCents: 2500,
      alertThresholdGrams: 150,
      densityThousandths: null,
      archivedAt: null
    }
  ])
  resetSlicedFilesFake()
  resetClientsFake()
  const clientId = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: "3 place Carnot, 69002 Lyon"
    })
  )
  const file = await run(
    addSlicedFile({
      ...sampleValues,
      copies: 4,
      filamentHundredthsGrams: 8000,
      printSeconds: 7200
    })
  )
  await run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
      return yield* Effect.orDie(
        createQuote({
          clientId,
          subject: "Supports de téléphone",
          slicedFileId: file.id,
          spoolId: 1,
          printerId: 1,
          name: "phone-stand",
          quantity: 10,
          realMarginPercent: 50
        })
      )
    }).pipe(Effect.provide(TestClock.layer()))
  )
})

describe("sendQuote", () => {
  it("sends the email from the sender address of the settings to the client, with its subject, its message and the PDF attached", async () => {
    expect(await send()).toEqual({
      ok: true,
      value: { to: "contact@garage-moreau.fr" }
    })

    const [mail, ...others] = fakeSentMails()
    expect(others).toEqual([])
    expect(mail).toMatchObject({
      from: { name: "Atelier Dupont 3D", address: "devis@atelier-dupont.fr" },
      to: "contact@garage-moreau.fr",
      subject: email.subject,
      text: email.message
    })
    expect(mail?.attachments).toHaveLength(1)
    const [pdf] = mail?.attachments ?? []
    expect(pdf?.filename).toBe("D-20261209-01.pdf")
    expect(pdf?.contentType).toBe("application/pdf")
    expect(
      Buffer.from(pdf?.content.subarray(0, 5) ?? []).toString("latin1")
    ).toBe("%PDF-")
  })

  it("marks the quote sent, at the moment the email left", async () => {
    await send()

    expect(await status()).toBe("sent")
    expect(fakeQuoteRows()[0]?.sentAt).toEqual(new Date(sentAt))
  })

  it("keeps on the quote the header and the legal notices of the PDF it sent", async () => {
    await send()

    const header = quoteHeaderExample
    expect(fakeQuoteRows()[0]?.sentPdfHeader).toEqual({
      header,
      legalNotice: quoteDefaultsExample.legalNotice
    })
  })

  it("keeps on the quote the logo of the PDF it sent, and draws it in the PDF", async () => {
    await runResultOnFakes(saveCompanyLogo(logoFile(pngLogoBytes, "logo.png")))

    await send()

    const id = fakeQuoteRows()[0]?.id ?? 0
    expect(await run(getSentLogo(id))).toEqual({
      bytes: pngLogoBytes,
      mimeType: "image/png"
    })
    const content = fakeSentMails()[0]?.attachments[0]?.content
    expect(Buffer.from(content ?? []).toString("latin1")).toMatch(
      /\/Subtype \/Image/
    )
  })

  it("sends the PDF without the logo when the logo saved cannot be read", async () => {
    // Saved before the server checked that a logo decodes (issue #227).
    await run(
      writeCompanyLogo({ bytes: corruptPngLogoBytes, mimeType: "image/png" })
    )

    await send()

    expect(await status()).toBe("sent")
    const content = fakeSentMails()[0]?.attachments[0]?.content
    expect(Buffer.from(content ?? []).toString("latin1")).not.toMatch(
      /\/Subtype \/Image/
    )
  })

  it("keeps no logo on a quote sent without one", async () => {
    await send()

    expect(await run(getSentLogo(fakeQuoteRows()[0]?.id ?? 0))).toBeUndefined()
  })

  it("keeps nothing on a quote whose email does not leave", async () => {
    failFakeMails(true)

    await send()

    expect(fakeQuoteRows()[0]?.sentPdfHeader).toBeNull()
  })

  it("sends without a name when the settings have none", async () => {
    resetSettingsFake({
      ...settings("devis@atelier-dupont.fr"),
      companyName: null
    })

    await send()

    expect(fakeSentMails()[0]?.from).toEqual({
      name: null,
      address: "devis@atelier-dupont.fr"
    })
  })

  it("leaves the quote a draft when the email does not leave, and sends it on a new try", async () => {
    failFakeMails(true)

    expect(await send()).toEqual({ ok: false, error: "MailNotSent" })
    expect(await status()).toBe("draft")
    expect(fakeQuoteRows()[0]?.sentAt).toBeNull()

    failFakeMails(false)
    expect(await send()).toEqual({
      ok: true,
      value: { to: "contact@garage-moreau.fr" }
    })
    expect(await status()).toBe("sent")
    expect(fakeSentMails()).toHaveLength(1)
  })

  it("sends nothing without a sender address in the settings, and the quote stays a draft", async () => {
    resetSettingsFake(settings(null))

    expect(await send()).toEqual({ ok: false, error: "MissingSenderEmail" })
    expect(fakeSentMails()).toEqual([])
    expect(await status()).toBe("draft")
  })

  it("sends nothing for a quote that is no longer a draft", async () => {
    setFakeQuoteStatus(1, "sent")

    expect(await send()).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(fakeSentMails()).toEqual([])
  })

  it("sends nothing for a draft past its end of validity: sent, it could never be accepted", async () => {
    expect(await sendLate()).toEqual({ ok: false, error: "DraftExpired" })
    expect(fakeSentMails()).toEqual([])
    expect(await status()).toBe("draft")
  })

  it("keeps a quote that left the drafts while its email was sent", async () => {
    afterFakeMailSent(() => setFakeQuoteStatus(1, "cancelled"))

    expect(await send()).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(await status()).toBe("cancelled")
  })

  it("stops on a quote that does not exist", async () => {
    await expect(send("D-20261209-02")).rejects.toThrow(
      "No quote D-20261209-02"
    )
    await expect(send("D-2026")).rejects.toThrow("No quote D-2026")
    expect(fakeSentMails()).toEqual([])
  })
})

describe("sendQuote without email configured", () => {
  it("stops, sends nothing, and the quote stays a draft: the screen never offers it", async () => {
    await expect(
      runResultOnFakes(
        sendQuote(number, email).pipe(Effect.provide(disabledFakeMailerLayer))
      )
    ).rejects.toThrow("Email sending is disabled")
    expect(fakeSentMails()).toEqual([])
    expect(await status()).toBe("draft")
  })
})

describe("emailEnabled", () => {
  it("says whether the quotes can be emailed", async () => {
    expect(await run(emailEnabled.pipe(Effect.provide(fakeMailerLayer)))).toBe(
      true
    )
    expect(
      await run(emailEnabled.pipe(Effect.provide(disabledFakeMailerLayer)))
    ).toBe(false)
  })
})

describe("getQuotePage", () => {
  const page = (quoteNumber: string) =>
    run(getQuotePage(quoteNumber).pipe(Effect.provide(fakeMailerLayer)))

  it("reads the quote, its PDF, its prints, the choices of a draft and whether it can be emailed, in one request", async () => {
    const found = await page(number)

    expect(found.quote?.quoteNumber).toBe(number)
    expect(found.pdf).not.toBeNull()
    expect(found.prints).not.toBeNull()
    expect(found.choices.spools.length).toBeGreaterThan(0)
    expect(found.emailEnabled).toBe(true)
  })

  it("gives null for the quote, its PDF and its prints when there is no quote with this number", async () => {
    const missing = await page("D-20261209-02")

    expect(missing.quote).toBeNull()
    expect(missing.pdf).toBeNull()
    expect(missing.prints).toBeNull()
  })
})

describe("markQuoteSent", () => {
  it("marks the draft sent at this moment, without any email", async () => {
    expect(await markSent()).toEqual({ ok: true, value: undefined })

    expect(await status()).toBe("sent")
    expect(fakeQuoteRows()[0]?.sentAt).toEqual(new Date(sentAt))
    expect(fakeSentMails()).toEqual([])
  })

  it("keeps on the quote the header and the legal notices of its PDF", async () => {
    await markSent()

    const header = quoteHeaderExample
    expect(fakeQuoteRows()[0]?.sentPdfHeader).toEqual({
      header,
      legalNotice: quoteDefaultsExample.legalNotice
    })
  })

  it("keeps on the quote the logo of its PDF", async () => {
    await runResultOnFakes(saveCompanyLogo(logoFile(pngLogoBytes, "logo.png")))

    await markSent()

    expect(await run(getSentLogo(fakeQuoteRows()[0]?.id ?? 0))).toEqual({
      bytes: pngLogoBytes,
      mimeType: "image/png"
    })
  })

  it("needs no sender address in the settings: the printer sends the PDF himself", async () => {
    resetSettingsFake(settings(null))

    expect(await markSent()).toEqual({ ok: true, value: undefined })
    expect(await status()).toBe("sent")
  })

  it("refuses a quote that is no longer a draft", async () => {
    setFakeQuoteStatus(1, "accepted")

    expect(await markSent()).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(await status()).toBe("accepted")
    expect(fakeQuoteRows()[0]?.sentAt).toBeNull()
  })

  it("refuses a draft past its end of validity", async () => {
    expect(await markSentLate()).toEqual({ ok: false, error: "DraftExpired" })
    expect(await status()).toBe("draft")
  })

  it("stops when an email is configured: the quote is sent by email then", async () => {
    await expect(markSent(number, fakeMailerLayer)).rejects.toThrow(
      "Email sending is enabled"
    )
    expect(await status()).toBe("draft")
  })

  it("stops on a quote that does not exist", async () => {
    await expect(markSent("D-20261209-02")).rejects.toThrow(
      "No quote D-20261209-02"
    )
  })
})
