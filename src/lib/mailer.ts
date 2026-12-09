import { Config, Context, Data, Effect, Layer, Redacted } from "effect"
import { createTransport } from "nodemailer"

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

// Sends through the SMTP server of SMTP_URL (.env.local in development,
// Mailpit of compose.yml locally and in the e2e tests).
export const mailerLayer = Layer.effect(
  Mailer,
  Effect.gen(function* () {
    const url = yield* Config.Redacted("SMTP_URL")
    const transport = createTransport(Redacted.value(url))
    return {
      send: ({ from, to, subject, text, attachments }) =>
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
        }).pipe(
          Effect.tapError((cause) => Effect.logError("Email not sent", cause)),
          Effect.mapError(() => new MailNotSent()),
          Effect.asVoid
        )
    }
  })
)
