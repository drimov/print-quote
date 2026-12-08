import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/clients/")({ component: Clients })

function Clients() {
  return null
}
