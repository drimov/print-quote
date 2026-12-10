import { ConfigProvider, Effect, Exit, Logger } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  Mailer,
  mailerLayer,
  MailNotSent,
  type MailMessage
} from "@/lib/mailer"

// The Resend SDK and nodemailer replaced by fakes: no network in these tests.
const fakes = vi.hoisted(() => ({
  resendKeys: [] as string[],
  resendSend: vi.fn(),
  smtpUrls: [] as string[],
  smtpSend: vi.fn()
}))

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: fakes.resendSend }
    constructor(key: string) {
      fakes.resendKeys.push(key)
    }
  }
}))

vi.mock("nodemailer", () => ({
  createTransport: (url: string) => {
    fakes.smtpUrls.push(url)
    return { sendMail: fakes.smtpSend }
  }
}))

const pdf = new Uint8Array([37, 80, 68, 70])

const message: MailMessage = {
  from: { name: "Atelier 3D", address: "devis@atelier.fr" },
  to: "client@example.com",
  subject: "Devis D-2026-001",
  text: "Bonjour, voici votre devis.",
  attachments: [
    { filename: "D-2026-001.pdf", content: pdf, contentType: "application/pdf" }
  ]
}

// The server log of the sends, kept here instead of being printed.
let logs: unknown[][] = []
const logCollector = Logger.make(({ message }) => {
  logs.push([message].flat())
})

// Sends the message through the real layer, configured by the given variables.
function sendWith(env: Record<string, string>, mail: MailMessage = message) {
  return Effect.runPromiseExit(
    Effect.gen(function* () {
      const mailer = yield* Mailer
      yield* mailer.send(mail)
    }).pipe(
      Effect.provide(mailerLayer),
      Effect.provide(Logger.layer([logCollector])),
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env)))
    )
  )
}

beforeEach(() => {
  logs = []
  fakes.resendKeys.length = 0
  fakes.smtpUrls.length = 0
  fakes.resendSend.mockReset()
  fakes.resendSend.mockResolvedValue({
    data: { id: "email-1" },
    error: null,
    headers: null
  })
  fakes.smtpSend.mockReset()
  fakes.smtpSend.mockResolvedValue({ messageId: "smtp-1" })
})

describe("mailerLayer with RESEND_API_KEY", () => {
  it("sends the email and its PDF through Resend, not SMTP", async () => {
    const exit = await sendWith({
      RESEND_API_KEY: "re_test_key",
      SMTP_URL: "smtp://localhost:1025"
    })

    expect(Exit.isSuccess(exit)).toBe(true)
    expect(fakes.resendKeys).toEqual(["re_test_key"])
    expect(fakes.resendSend).toHaveBeenCalledTimes(1)
    expect(fakes.resendSend).toHaveBeenCalledWith({
      from: "Atelier 3D <devis@atelier.fr>",
      to: "client@example.com",
      subject: "Devis D-2026-001",
      text: "Bonjour, voici votre devis.",
      attachments: [
        {
          filename: "D-2026-001.pdf",
          content: Buffer.from(pdf),
          contentType: "application/pdf"
        }
      ]
    })
    expect(fakes.smtpSend).not.toHaveBeenCalled()
  })

  it("sends from the bare address when the sender has no name", async () => {
    await sendWith(
      { RESEND_API_KEY: "re_test_key" },
      { ...message, from: { name: null, address: "devis@atelier.fr" } }
    )

    expect(fakes.resendSend).toHaveBeenCalledWith(
      expect.objectContaining({ from: "devis@atelier.fr" })
    )
  })

  it("quotes a sender name holding <, > or a comma, as the SMTP path does", async () => {
    await sendWith(
      { RESEND_API_KEY: "re_test_key" },
      {
        ...message,
        from: { name: 'Dupont, <3D> "Pro"', address: "devis@atelier.fr" }
      }
    )

    expect(fakes.resendSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '"Dupont, <3D> \\"Pro\\"" <devis@atelier.fr>'
      })
    )
  })

  it("fails with MailNotSent when Resend answers with an error", async () => {
    fakes.resendSend.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "Invalid from" },
      headers: null
    })

    const exit = await sendWith({ RESEND_API_KEY: "re_test_key" })

    expect(exit).toEqual(Exit.fail(new MailNotSent()))
    expect(logs).toEqual([["Email not sent", expect.anything()]])
  })

  it("fails with MailNotSent when Resend cannot be reached", async () => {
    fakes.resendSend.mockRejectedValue(new Error("fetch failed"))

    const exit = await sendWith({ RESEND_API_KEY: "re_test_key" })

    expect(exit).toEqual(Exit.fail(new MailNotSent()))
    expect(logs).toEqual([["Email not sent", expect.anything()]])
  })
})

describe("mailerLayer without RESEND_API_KEY", () => {
  it("sends the email and its PDF through the SMTP server", async () => {
    const exit = await sendWith({ SMTP_URL: "smtp://localhost:1025" })

    expect(Exit.isSuccess(exit)).toBe(true)
    expect(fakes.smtpUrls).toEqual(["smtp://localhost:1025"])
    expect(fakes.smtpSend).toHaveBeenCalledWith({
      from: { name: "Atelier 3D", address: "devis@atelier.fr" },
      to: "client@example.com",
      subject: "Devis D-2026-001",
      text: "Bonjour, voici votre devis.",
      attachments: [
        {
          filename: "D-2026-001.pdf",
          content: Buffer.from(pdf),
          contentType: "application/pdf"
        }
      ]
    })
    expect(fakes.resendSend).not.toHaveBeenCalled()
  })

  it("ignores an empty RESEND_API_KEY", async () => {
    await sendWith({ RESEND_API_KEY: "", SMTP_URL: "smtp://localhost:1025" })

    expect(fakes.resendKeys).toEqual([])
    expect(fakes.smtpSend).toHaveBeenCalledTimes(1)
  })

  it("fails with MailNotSent when the SMTP server refuses", async () => {
    fakes.smtpSend.mockRejectedValue(new Error("ECONNREFUSED"))

    const exit = await sendWith({ SMTP_URL: "smtp://localhost:1025" })

    expect(exit).toEqual(Exit.fail(new MailNotSent()))
    expect(logs).toEqual([["Email not sent", expect.anything()]])
  })
})

// The mailer of the real layer, configured by the given variables.
function mailerWith(env: Record<string, string>) {
  return Effect.runPromiseExit(
    Effect.gen(function* () {
      return yield* Mailer
    }).pipe(
      Effect.provide(mailerLayer),
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env)))
    )
  )
}

describe("mailerLayer enabled", () => {
  it("says the email is enabled with RESEND_API_KEY or SMTP_URL", async () => {
    const configs: Record<string, string>[] = [
      { RESEND_API_KEY: "re_test_key" },
      { SMTP_URL: "smtp://localhost:1025" }
    ]
    for (const env of configs) {
      const exit = await mailerWith(env)
      expect(Exit.isSuccess(exit) && exit.value.enabled).toBe(true)
    }
  })
})

describe("mailerLayer with EMAIL_ENABLED", () => {
  it("turns the email off despite RESEND_API_KEY or SMTP_URL", async () => {
    const exit = await mailerWith({
      EMAIL_ENABLED: "false",
      RESEND_API_KEY: "re_test_key",
      SMTP_URL: "smtp://localhost:1025"
    })

    expect(Exit.isSuccess(exit) && exit.value.enabled).toBe(false)
    expect(fakes.resendKeys).toEqual([])
    expect(fakes.smtpUrls).toEqual([])
  })

  it("keeps the email on when true", async () => {
    const exit = await mailerWith({
      EMAIL_ENABLED: "true",
      SMTP_URL: "smtp://localhost:1025"
    })

    expect(Exit.isSuccess(exit) && exit.value.enabled).toBe(true)
  })

  it("stops the server on a value that is not a boolean", async () => {
    const exit = await mailerWith({
      EMAIL_ENABLED: "maybe",
      SMTP_URL: "smtp://localhost:1025"
    })

    expect(Exit.isFailure(exit)).toBe(true)
  })
})

describe("mailerLayer without any email configuration", () => {
  it("starts with the email disabled, and sends nothing", async () => {
    const exit = await mailerWith({})

    expect(Exit.isSuccess(exit) && exit.value.enabled).toBe(false)
    expect(fakes.resendKeys).toEqual([])
    expect(fakes.smtpUrls).toEqual([])
  })

  it("treats an empty RESEND_API_KEY and an empty SMTP_URL as missing", async () => {
    const exit = await mailerWith({ RESEND_API_KEY: "", SMTP_URL: "" })

    expect(Exit.isSuccess(exit) && exit.value.enabled).toBe(false)
  })

  it("stops on an email sent anyway: the app never offers it", async () => {
    const exit = await sendWith({})

    expect(Exit.hasDies(exit)).toBe(true)
    expect(fakes.resendSend).not.toHaveBeenCalled()
    expect(fakes.smtpSend).not.toHaveBeenCalled()
  })
})
