import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema } from "effect"

import { clients } from "@/data/schema"

// The address and the email have no maximum in INTENT.md: 200 characters for
// the address (to confirm), 254 for the email (the RFC 5321 limit).
const addressMaxLength = 200
export const emailMaxLength = 254

// The email format of the HTML standard (WHATWG, input type="email").
export const emailPattern =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/

const contactName = (label: string) => (schema: Schema.String) =>
  schema.check(
    Schema.isBetweenLength(2, 20, {
      message: `Le ${label} du contact fait de 2 à 20 caractères.`
    })
  )

// A new client, from its table (INTENT.md, Client): company up to 100
// characters, contact names of 2 to 20, a required email in the email format,
// and at least the company or the contact's last name.
export const newClientSchema = createInsertSchema(clients, {
  company: (schema) =>
    schema.check(
      Schema.isPattern(/\S/, {
        message: "La société ne peut pas être vide."
      }),
      Schema.isMaxLength(100, {
        message: "La société fait 100 caractères au plus."
      })
    ),
  contactLastName: contactName("nom"),
  contactFirstName: contactName("prénom"),
  email: (schema) =>
    schema.check(
      Schema.isNonEmpty({ message: "L’email est obligatoire." }),
      Schema.isMaxLength(emailMaxLength, {
        message: `L’email fait ${emailMaxLength} caractères au plus.`
      }),
      Schema.isPattern(emailPattern, {
        message: "Email invalide, par exemple contact@exemple.fr."
      })
    ),
  address: (schema) =>
    schema.check(
      Schema.isMaxLength(addressMaxLength, {
        message: `L’adresse fait ${addressMaxLength} caractères au plus.`
      })
    )
}).check(
  Schema.makeFilter((client) =>
    client.company || client.contactLastName
      ? undefined
      : {
          path: ["company"],
          issue: "Renseignez la société ou le nom du contact."
        }
  )
)

export type NewClientFields = typeof newClientSchema.Type

export const newClientValidator = Schema.toStandardSchemaV1(newClientSchema)

export type CheckResult<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<keyof A, string>> }

// Checks the form before sending it: the message of each refused field, by field.
export function checkClient(input: unknown): CheckResult<NewClientFields> {
  const result = newClientValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof NewClientFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof NewClientFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
