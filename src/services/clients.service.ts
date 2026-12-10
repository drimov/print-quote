import { DateTime, Effect } from "effect"

import {
  addClient as insertClient,
  archiveClient as archiveClientRow,
  getClient as readClient,
  listArchivedClients as readArchivedClients,
  listClients as readClients,
  restoreClient as restoreClientRow,
  updateClient as updateClientRow
} from "@/data/clients.repository"
import type { NewClientFields } from "@/services/clients.validator"
import { shownDay } from "@/services/settings.service"

// A client as the form and its server functions check it.
export type NewClient = NewClientFields

// An active client, as the lists and the choices of a quote name it.
export type ActiveClient = {
  id: number
  name: string
  email: string
}

// A client of the list, with the revenue of its accepted quotes in cents.
export type ClientRow = ActiveClient & { revenueCents: number }

export type ArchivedClientRow = {
  id: number
  name: string
  // The day it was archived, as "15 oct.".
  archivedOn: string
}

// A client's record, ready to show, with the fields of its form.
export type ClientRecord = {
  id: number
  name: string
  // "Prénom Nom", or null without a contact name.
  contact: string | null
  email: string
  address: string | null
  // The day it was archived, null while it is active.
  archivedOn: string | null
  fields: NewClient
}

// The name a client is shown with: its company, otherwise its contact's name.
export function clientName(
  client: Pick<NewClient, "company" | "contactLastName" | "contactFirstName">
) {
  if (client.company) return client.company
  return contactName(client)
}

function contactName(
  client: Pick<NewClient, "contactLastName" | "contactFirstName">
) {
  return [client.contactFirstName, client.contactLastName]
    .filter(Boolean)
    .join(" ")
}

// The active clients, in the order they were added. Their revenue comes from
// their quotes: listClientsWithRevenue in the quotes service.
export const listClients = Effect.map(readClients, (clients) =>
  clients.map((client): ActiveClient => ({
    id: client.id,
    name: clientName(client),
    email: client.email
  }))
)

// The archives, the latest archived client first.
export const listArchivedClients = Effect.gen(function* () {
  const day = yield* shownDay
  return (yield* readArchivedClients).map((client): ArchivedClientRow => ({
    id: client.id,
    name: clientName(client),
    archivedOn: day(client.archivedAt)
  }))
})

// A client's record, active or archived; undefined when there is none.
export const getClient = (id: number) =>
  Effect.gen(function* () {
    const client = yield* readClient(id)
    if (!client) return undefined
    const day = yield* shownDay
    const fields: NewClient = {
      company: client.company,
      contactLastName: client.contactLastName,
      contactFirstName: client.contactFirstName,
      email: client.email,
      address: client.address
    }
    const record: ClientRecord = {
      id: client.id,
      name: clientName(client),
      contact: contactName(client) || null,
      email: client.email,
      address: client.address,
      archivedOn: client.archivedAt ? day(client.archivedAt) : null,
      fields
    }
    return record
  })

export const addClient = (input: NewClient) => insertClient(input)

export const updateClient = (id: number, input: NewClient) =>
  updateClientRow(id, input)

// Archives a client now: it leaves the lists, its row (and its quotes) stay.
export const archiveClient = (id: number) =>
  Effect.flatMap(DateTime.now, (now) =>
    archiveClientRow(id, DateTime.toDateUtc(now))
  )

export const restoreClient = (id: number) => restoreClientRow(id)
