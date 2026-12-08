import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/spools/")({ component: Spools })

function Spools() {
  return null
}
