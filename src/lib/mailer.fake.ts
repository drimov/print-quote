import { Effect, Layer } from "effect"

import { Mailer, MailNotSent, type MailMessage } from "@/lib/mailer"

// The emails "sent" in memory, for the tests only: never a real SMTP server.
let sent: MailMessage[] = []
let failing = false
let afterSend: () => void = () => {}

export function resetMailerFake() {
  sent = []
  failing = false
  afterSend = () => {}
}

// The emails sent since the last reset, in their order.
export const fakeSentMails = () => [...sent]

// Every email fails to leave until this is called again with false.
export function failFakeMails(fail: boolean) {
  failing = fail
}

// Runs once an email has left, to change the data in between.
export function afterFakeMailSent(callback: () => void) {
  afterSend = callback
}

export const fakeMailerLayer = Layer.succeed(Mailer, {
  enabled: true,
  send: (message) =>
    failing
      ? Effect.fail(new MailNotSent())
      : Effect.sync(() => {
          sent.push(message)
          afterSend()
        })
})

// A server without any email configured: the email is disabled.
export const disabledFakeMailerLayer = Layer.succeed(Mailer, {
  enabled: false,
  send: () => Effect.die(new Error("Email sending is disabled"))
})
