import { Effect } from "effect"

import type * as Real from "@/data/clients.repository"

// In-memory clients, for the tests only.
let rows: Real.Client[] = []
let lastId = 0

export function resetClientsFake() {
  rows = []
  lastId = 0
}

export function fakeClientRows() {
  return rows.map((row) => ({ ...row }))
}

export const listClients: typeof Real.listClients = Effect.sync(() =>
  fakeClientRows()
)

export const addClient: typeof Real.addClient = (client) =>
  Effect.sync(() => {
    lastId += 1
    rows.push({
      id: lastId,
      company: client.company ?? null,
      contactLastName: client.contactLastName ?? null,
      contactFirstName: client.contactFirstName ?? null,
      email: client.email,
      address: client.address ?? null
    })
    return lastId
  })
