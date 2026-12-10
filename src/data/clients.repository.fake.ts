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
  fakeClientRows().filter((row) => row.archivedAt === null)
)

export const listArchivedClients: typeof Real.listArchivedClients = Effect.sync(
  () =>
    fakeClientRows()
      .flatMap((row) =>
        row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
      )
      .sort(
        (a, b) => b.archivedAt.getTime() - a.archivedAt.getTime() || b.id - a.id
      )
)

export const getClient: typeof Real.getClient = (id) =>
  Effect.sync(() => fakeClientRows().find((row) => row.id === id))

export const addClient: typeof Real.addClient = (client) =>
  Effect.sync(() => {
    lastId += 1
    rows.push({
      id: lastId,
      company: client.company ?? null,
      contactLastName: client.contactLastName ?? null,
      contactFirstName: client.contactFirstName ?? null,
      email: client.email,
      address: client.address ?? null,
      archivedAt: client.archivedAt ?? null
    })
    return lastId
  })

function change(id: number, changes: Partial<Real.Client>) {
  rows = rows.map((row) => (row.id === id ? { ...row, ...changes } : row))
}

export const updateClient: typeof Real.updateClient = (id, fields) =>
  Effect.sync(() =>
    change(id, {
      company: fields.company ?? null,
      contactLastName: fields.contactLastName ?? null,
      contactFirstName: fields.contactFirstName ?? null,
      email: fields.email,
      address: fields.address ?? null
    })
  )

export const archiveClient: typeof Real.archiveClient = (id, at) =>
  Effect.sync(() => change(id, { archivedAt: at }))

export const restoreClient: typeof Real.restoreClient = (id) =>
  Effect.sync(() => change(id, { archivedAt: null }))
