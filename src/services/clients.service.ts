import { Effect } from "effect"

import {
  addClient as insertClient,
  listClients as readClients
} from "@/data/clients.repository"
import type { NewClientFields } from "@/services/clients.validator"

// A new client as the form and its server function check it.
export type NewClient = NewClientFields

export type ClientRow = {
  id: number
  name: string
  email: string
  revenueCents: number
}

// The name a client is shown with: its company, otherwise its contact's name.
export function clientName(
  client: Pick<NewClient, "company" | "contactLastName" | "contactFirstName">
) {
  if (client.company) return client.company
  return [client.contactFirstName, client.contactLastName]
    .filter(Boolean)
    .join(" ")
}

// The client list, ready to show. The revenue comes from accepted quotes,
// which do not exist yet: every client stands at 0 until then.
export const listClients = Effect.map(readClients, (clients) =>
  clients.map((client): ClientRow => ({
    id: client.id,
    name: clientName(client),
    email: client.email,
    revenueCents: 0
  }))
)

export const addClient = (input: NewClient) => insertClient(input)
