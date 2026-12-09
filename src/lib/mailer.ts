import { Config, Context, Data, Effect, Layer, Option, Redacted } from "effect"
import { createTransport } from "nodemailer"
import { Resend } from "resend"

// An email with its attachments, as the app sends it.
export type MailMessage = {
  from: { name: string | null; address: string }
  to: string
  subject: string
  text: string
  attachments: { filename: string; content: Uint8Array; contentType: string }[]
}

// The email did not leave (server unreachable, refused): the printer can try
// again. The cause stays in the server log.
export class MailNotSent extends Data.TaggedError("MailNotSent")<{}> {}

export type MailerShape = {
  readonly send: (message: MailMessage) => Effect.Effect<void, MailNotSent>
}

// Sends the emails of the app.
export class Mailer extends Context.Service<Mailer, MailerShape>()("Mailer") {}

// Logs the cause in the server log and turns it into the typed error.
const notSent = <A>(effect: Effect.Effect<A, unknown>) =>
  effect.pipe(
    Effect.tapError((cause) => Effect.logError("Email not sent", cause)),
    Effect.mapError(() => new MailNotSent()),
    Effect.asVoid
  )

// The `from` string of Resend: a name holding a special character is quoted
// (and its quotes and backslashes escaped), as nodemailer does for SMTP.
const fromHeader = ({ name, address }: MailMessage["from"]) => {
  if (!name) return address
  const display = /[<>,;:@()[\]\\".]/.test(name)
    ? `"${name.replace(/[\\"]/g, "\\$&")}"`
    : name
  return `${display} <${address}>`
}

// Production: sends through the Resend API with the key of RESEND_API_KEY.
const resendMailer = (apiKey: Redacted.Redacted<string>): MailerShape => {
  const resend = new Resend(Redacted.value(apiKey))
  return {
    send: ({ from, to, subject, text, attachments }) =>
      notSent(
        Effect.tryPromise({
          try: () =>
            resend.emails.send({
              from: fromHeader(from),
              to,
              subject,
              text,
              attachments: attachments.map((attachment) => ({
                ...attachment,
                content: Buffer.from(attachment.content)
              }))
            }),
          catch: (cause) => cause
        }).pipe(
          // Resend answers its errors instead of throwing them.
          Effect.flatMap(({ error }) =>
            error ? Effect.fail(error) : Effect.void
          )
        )
      )
  }
}

// Development, e2e and CI: sends through the SMTP server of SMTP_URL
// (Mailpit of compose.yml).
const smtpMailer = (url: Redacted.Redacted<string>): MailerShape => {
  const transport = createTransport(Redacted.value(url))
  return {
    send: ({ from, to, subject, text, attachments }) =>
      notSent(
        Effect.tryPromise({
          try: () =>
            transport.sendMail({
              from: from.name
                ? { name: from.name, address: from.address }
                : from.address,
              to,
              subject,
              text,
              attachments: attachments.map((attachment) => ({
                ...attachment,
                content: Buffer.from(attachment.content)
              }))
            }),
          catch: (cause) => cause
        })
      )
  }
}

// Resend when RESEND_API_KEY is set, otherwise SMTP_URL. Without either the
// layer fails: the app never starts unable to send its emails.
export const mailerLayer = Layer.effect(
  Mailer,
  Effect.gen(function* () {
    const apiKey = yield* Config.option(Config.Redacted("RESEND_API_KEY"))
    if (Option.isSome(apiKey)) return resendMailer(apiKey.value)
    return smtpMailer(yield* Config.Redacted("SMTP_URL"))
  })
)
