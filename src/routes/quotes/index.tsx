import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/quotes/")({ component: Quotes })

function Quotes() {
  return null
}
