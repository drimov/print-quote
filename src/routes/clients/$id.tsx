import { createFileRoute, notFound } from "@tanstack/react-router"

import { ClientDetailScreen } from "@/routes/clients/-components/client-detail-screen"
import {
  archiveClientFn,
  getClientPageFn,
  restoreClientFn,
  updateClientFn
} from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"
import { parseClientId } from "@/services/clients.validator"

// An id that is not a client id, or an unknown client, is the not found page.
export const Route = createFileRoute("/clients/$id")({
  loader: async ({ params }) => {
    const id = parseClientId(params.id)
    if (id === undefined) throw notFound()
    const { client, quotes } = await getClientPageFn({ data: { id } })
    if (!client) throw notFound()
    return { client, quotes }
  },
  component: ClientDetail
})

function ClientDetail() {
  const { client, quotes } = Route.useLoaderData()
  const data = { id: client.id }
  return (
    <ClientDetailScreen
      client={client}
      quotes={quotes}
      updateClient={(input: NewClient) =>
        updateClientFn({ data: { ...data, client: input } })
      }
      archiveClient={() => archiveClientFn({ data })}
      restoreClient={() => restoreClientFn({ data })}
    />
  )
}
