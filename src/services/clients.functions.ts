import { createServerFn } from "@tanstack/react-start"

import {
  addClient,
  archiveClient,
  getClient,
  listArchivedClients,
  listClients,
  restoreClient,
  updateClient
} from "@/services/clients.service"
import {
  clientIdValidator,
  newClientValidator,
  updateClientValidator
} from "@/services/clients.validator"
import { listClientsWithRevenue } from "@/services/quotes.service"
import { run } from "@/services/runtime"

// The active clients to choose from, without their revenue.
export const listClientsFn = createServerFn({ method: "GET" }).handler(() =>
  run(listClients)
)

// The active clients with their revenue, for the clients screen.
export const listClientsWithRevenueFn = createServerFn({
  method: "GET"
}).handler(() => run(listClientsWithRevenue))

export const listArchivedClientsFn = createServerFn({ method: "GET" }).handler(
  () => run(listArchivedClients)
)

// A client's record; null when there is none with this id.
export const getClientFn = createServerFn({ method: "GET" })
  .validator(clientIdValidator)
  .handler(async ({ data }) => (await run(getClient(data.id))) ?? null)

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
