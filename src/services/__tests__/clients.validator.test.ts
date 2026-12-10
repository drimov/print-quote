import { describe, expect, it } from "vite-plus/test"

import {
  checkClient,
  parseClientId,
  updateClientValidator
} from "@/services/clients.validator"

const valid = {
  company: "Boutique Tactical Lyon",
  contactLastName: "Benali",
  contactFirstName: "Karim",
  email: "commandes@tactical-lyon.fr",
  address: "14 rue Paul-Bert, 69003 Lyon"
}

const none = {
  company: null,
  contactLastName: null,
  contactFirstName: null,
  address: null
}

describe("checkClient", () => {
  it("accepts a client with every field", () => {
    expect(checkClient(valid)).toEqual({ ok: true, value: valid })
  })

  it("accepts a company alone with an email", () => {
    const client = { ...none, company: "Garage Moreau", email: "a@b.fr" }
    expect(checkClient(client)).toEqual({ ok: true, value: client })
  })

  it("accepts a contact last name alone with an email", () => {
    const client = { ...none, contactLastName: "Rey", email: "a@b.fr" }
    expect(checkClient(client)).toEqual({ ok: true, value: client })
  })

  it("refuses a client with neither a company nor a contact last name", () => {
    expect(
      checkClient({ ...none, contactFirstName: "Thomas", email: "a@b.fr" })
    ).toEqual({
      ok: false,
      errors: { company: "Renseignez la société ou le nom du contact." }
    })
  })

  it("refuses a company made of spaces", () => {
    expect(checkClient({ ...none, company: "   ", email: "a@b.fr" })).toEqual({
      ok: false,
      errors: { company: "La société ne peut pas être vide." }
    })
  })

  it("refuses an email in the wrong format", () => {
    expect(checkClient({ ...valid, email: "contact@" })).toEqual({
      ok: false,
      errors: { email: "Email invalide, par exemple contact@exemple.fr." }
    })
  })

  it("refuses a missing email", () => {
    expect(checkClient({ ...valid, email: "" })).toEqual({
      ok: false,
      errors: { email: "L’email est obligatoire." }
    })
  })

  it("accepts contact names of 2 to 20 characters and a company of 100", () => {
    const client = {
      ...valid,
      company: "a".repeat(100),
      contactLastName: "ab",
      contactFirstName: "a".repeat(20)
    }
    expect(checkClient(client)).toEqual({ ok: true, value: client })
  })

  it.each([
    ["contactLastName", "a", "Le nom du contact fait de 2 à 20 caractères."],
    [
      "contactLastName",
      "a".repeat(21),
      "Le nom du contact fait de 2 à 20 caractères."
    ],
    [
      "contactFirstName",
      "a",
      "Le prénom du contact fait de 2 à 20 caractères."
    ],
    [
      "contactFirstName",
      "a".repeat(21),
      "Le prénom du contact fait de 2 à 20 caractères."
    ],
    ["company", "a".repeat(101), "La société fait 100 caractères au plus."],
    ["address", "a".repeat(201), "L’adresse fait 200 caractères au plus."],
    ["email", `${"a".repeat(250)}@b.fr`, "L’email fait 254 caractères au plus."]
  ])("refuses a %s out of its length limits", (field, value, message) => {
    expect(checkClient({ ...valid, [field]: value })).toEqual({
      ok: false,
      errors: { [field]: message }
    })
  })
})

describe("updateClientValidator", () => {
  const validate = (input: unknown) =>
    updateClientValidator["~standard"].validate(input)

  it("accepts a client id with the form's fields, never the archiving date", () => {
    const archivedAt = new Date("2026-10-15T08:00:00Z")
    expect(validate({ id: 3, client: { ...valid, archivedAt } })).toEqual({
      value: { id: 3, client: valid }
    })
  })

  it("refuses an email in the wrong format", () => {
    expect(
      validate({ id: 3, client: { ...valid, email: "contact@" } })
    ).toHaveProperty("issues")
  })

  it("refuses an id that is not a client id", () => {
    expect(validate({ id: 0, client: valid })).toHaveProperty("issues")
  })
})

describe("parseClientId", () => {
  it.each([
    ["1", 1],
    ["42", 42],
    ["2147483647", 2147483647]
  ])("reads the client id %s", (param, id) => {
    expect(parseClientId(param)).toBe(id)
  })

  it.each(["c1", "0", "-1", "1.5", "2147483648", ""])(
    "reads no client id from %j",
    (param) => {
      expect(parseClientId(param)).toBeUndefined()
    }
  )
})
