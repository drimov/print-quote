import { createFileRoute, notFound } from "@tanstack/react-router"

import { ClientDetailScreen } from "@/routes/clients/-components/client-detail-screen"
import { clientDetailsFixture } from "@/routes/clients/-components/client-detail.fixtures"

export const Route = createFileRoute("/clients/$id")({
  loader: ({ params }) => {
    const client = clientDetailsFixture[params.id]
    if (!client) throw notFound()
    return client
  },
  component: ClientDetail
})

function ClientDetail() {
  const client = Route.useLoaderData()
  return <ClientDetailScreen client={client} />
}
