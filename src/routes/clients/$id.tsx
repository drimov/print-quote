import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/clients/$id")({
  component: ClientDetail
})

function ClientDetail() {
  return null
}
