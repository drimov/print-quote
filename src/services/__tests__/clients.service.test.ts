import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  fakeClientRows,
  resetClientsFake
} from "@/data/clients.repository.fake"
import { addClient, clientName, listClients } from "@/services/clients.service"

vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const company = {
  company: "Boutique Tactical Lyon",
  contactLastName: "Benali",
  contactFirstName: "Karim",
  email: "commandes@tactical-lyon.fr",
  address: "14 rue Paul-Bert, 69003 Lyon"
}

const person = {
  company: null,
  contactLastName: "Rey",
  contactFirstName: "Thomas",
  email: "thomas.rey@exemple.fr",
  address: null
}

beforeEach(() => resetClientsFake())

describe("clientName", () => {
  it("is the company when there is one", () => {
    expect(clientName(company)).toBe("Boutique Tactical Lyon")
  })

  it("is the contact's first and last name without a company", () => {
    expect(clientName(person)).toBe("Thomas Rey")
  })

  it("is the contact's last name alone without a first name", () => {
    expect(clientName({ ...person, contactFirstName: null })).toBe("Rey")
  })
})

describe("clients service", () => {
  it("lists no client before the first one is added", async () => {
    expect(await run(listClients)).toEqual([])
  })

  it("adds a client, then lists it with its name, email and revenue", async () => {
    const id = await run(addClient(person))

    expect(fakeClientRows()).toEqual([{ id, ...person }])
    expect(await run(listClients)).toEqual([
      {
        id,
        name: "Thomas Rey",
        email: "thomas.rey@exemple.fr",
        revenueCents: 0
      }
    ])
  })

  it("lists the clients in the order they were added", async () => {
    await run(addClient(person))
    await run(addClient(company))

    expect((await run(listClients)).map((client) => client.name)).toEqual([
      "Thomas Rey",
      "Boutique Tactical Lyon"
    ])
  })
})
