import { createServerFn } from "@tanstack/react-start"

import {
  addClient,
  archiveClient,
  restoreClient,
  updateClient
} from "@/services/clients.service"
import {
  clientIdValidator,
  newClientValidator,
  updateClientValidator
} from "@/services/clients.validator"
import { getClientPage, getClientsPage } from "@/services/quotes.service"
import { run } from "@/services/runtime"

// The clients page: the active clients with their revenue and the archived
// ones, in one request.
export const getClientsPageFn = createServerFn({ method: "GET" }).handler(() =>
  run(getClientsPage)
)

// A client's page: its record, null when there is none with this id, and its
// quotes, in one request.
export const getClientPageFn = createServerFn({ method: "GET" })
  .validator(clientIdValidator)
  .handler(({ data }) => run(getClientPage(data.id)))

export const addClientFn = createServerFn({ method: "POST" })
  .validator(newClientValidator)
  .handler(({ data }) => run(addClient(data)))

export const updateClientFn = createServerFn({ method: "POST" })
  .validator(updateClientValidator)
  .handler(({ data }) => run(updateClient(data.id, data.client)))

export const archiveClientFn = createServerFn({ method: "POST" })
  .validator(clientIdValidator)
  .handler(({ data }) => run(archiveClient(data.id)))

export const restoreClientFn = createServerFn({ method: "POST" })
  .validator(clientIdValidator)
  .handler(({ data }) => run(restoreClient(data.id)))
