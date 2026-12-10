import { createFileRoute } from "@tanstack/react-router"

import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import {
  addClientFn,
  listArchivedClientsFn,
  listClientsWithRevenueFn,
  restoreClientFn
} from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"

export const Route = createFileRoute("/clients/")({
  loader: async () => {
    const [clients, archived] = await Promise.all([
      listClientsWithRevenueFn(),
      listArchivedClientsFn()
    ])
    return { clients, archived }
  },
  component: Clients
})

const addClient = (input: NewClient) => addClientFn({ data: input })
const restoreClient = (id: number) => restoreClientFn({ data: { id } })

function Clients() {
  const data = Route.useLoaderData()
  return (
    <ClientsScreen
      {...data}
      addClient={addClient}
      restoreClient={restoreClient}
    />
  )
}
