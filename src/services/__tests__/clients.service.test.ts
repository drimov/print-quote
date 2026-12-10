import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { currencyAndTimeZoneExample } from "@/data/__tests__/settings-fixtures"
import {
  fakeClientRows,
  resetClientsFake
} from "@/data/clients.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addClient,
  archiveClient,
  clientName,
  getClient,
  listArchivedClients,
  listClients,
  restoreClient,
  updateClient
} from "@/services/clients.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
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

beforeEach(() => {
  resetClientsFake()
  resetSettingsFake()
})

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

  it("adds a client, then lists it with its name and email", async () => {
    const id = await run(addClient(person))

    expect(fakeClientRows()).toEqual([{ id, ...person, archivedAt: null }])
    expect(await run(listClients)).toEqual([
      {
        id,
        name: "Thomas Rey",
        email: "thomas.rey@exemple.fr"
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

// Archives a client at a frozen time.
function archiveAt(id: number, isoTime: string) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(isoTime))
      yield* archiveClient(id)
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

describe("client record", () => {
  it("reads a client ready to show, with its form fields", async () => {
    const id = await run(addClient(company))

    expect(await run(getClient(id))).toEqual({
      id,
      name: "Boutique Tactical Lyon",
      contact: "Karim Benali",
      email: "commandes@tactical-lyon.fr",
      address: "14 rue Paul-Bert, 69003 Lyon",
      archivedOn: null,
      fields: company
    })
  })

  it("has no contact line for a company without a contact name", async () => {
    const id = await run(
      addClient({
        ...company,
        contactLastName: null,
        contactFirstName: null,
        address: null
      })
    )

    expect(await run(getClient(id))).toMatchObject({
      contact: null,
      address: null
    })
  })

  it("reads nothing for an unknown client", async () => {
    expect(await run(getClient(1))).toBeUndefined()
  })

  it("updates a client's email, then shows the new one", async () => {
    const id = await run(addClient(company))

    await run(updateClient(id, { ...company, email: "karim@tactical-lyon.fr" }))

    expect((await run(getClient(id)))?.email).toBe("karim@tactical-lyon.fr")
  })
})

describe("archiving a client", () => {
  it("moves it from the list to the archives, archived on the day of the workshop", async () => {
    const id = await run(addClient(person))
    await run(addClient(company))

    // 00:30 on October 15 in Paris, still October 14 in UTC.
    await archiveAt(id, "2026-10-14T22:30:00Z")

    expect((await run(listClients)).map((client) => client.name)).toEqual([
      "Boutique Tactical Lyon"
    ])
    expect(await run(listArchivedClients)).toEqual([
      { id, name: "Thomas Rey", archivedOn: "15 oct." }
    ])
  })

  it("shows the day of archiving in the time zone of the settings", async () => {
    resetSettingsFake({
      ...currencyAndTimeZoneExample,
      timeZone: "America/New_York"
    })
    const id = await run(addClient(person))

    // 00:30 on October 15 in Paris, still October 14 in New York.
    await archiveAt(id, "2026-10-14T22:30:00Z")

    expect(await run(listArchivedClients)).toEqual([
      { id, name: "Thomas Rey", archivedOn: "14 oct." }
    ])
    expect((await run(getClient(id)))?.archivedOn).toBe("14 oct.")
  })

  it("keeps the archived client readable, for its quotes", async () => {
    const id = await run(addClient(person))

    await archiveAt(id, "2026-10-15T10:00:00Z")

    expect(await run(getClient(id))).toMatchObject({
      id,
      name: "Thomas Rey",
      archivedOn: "15 oct."
    })
  })

  it("lists the latest archived client first", async () => {
    const first = await run(addClient(person))
    const second = await run(addClient(company))

    await archiveAt(first, "2026-10-15T10:00:00Z")
    await archiveAt(second, "2026-12-02T10:00:00Z")

    expect(await run(listArchivedClients)).toEqual([
      { id: second, name: "Boutique Tactical Lyon", archivedOn: "2 déc." },
      { id: first, name: "Thomas Rey", archivedOn: "15 oct." }
    ])
  })

  it("restores an archived client to the list", async () => {
    const id = await run(addClient(person))
    await archiveAt(id, "2026-10-15T10:00:00Z")

    await run(restoreClient(id))

    expect((await run(listClients)).map((client) => client.id)).toEqual([id])
    expect(await run(listArchivedClients)).toEqual([])
    expect((await run(getClient(id)))?.archivedOn).toBeNull()
  })
})
