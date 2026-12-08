import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/quotes/$number")({
  component: QuoteDetail
})

function QuoteDetail() {
  return null
}
