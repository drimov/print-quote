import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/printers/")({ component: Printers })

function Printers() {
  return null
}
