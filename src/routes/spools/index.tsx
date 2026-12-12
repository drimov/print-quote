import { createFileRoute } from "@tanstack/react-router"

import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import {
  addSpoolFn,
  archiveSpoolFn,
  getSpoolsPageFn,
  restoreSpoolFn,
  updateSpoolFn,
  weighSpoolFn
} from "@/services/spool.functions"
import type { SpoolInput, WeighingInput } from "@/services/spool.service"

export const Route = createFileRoute("/spools/")({
  loader: () => getSpoolsPageFn(),
  component: Spools
})

const addSpool = (input: SpoolInput) => addSpoolFn({ data: input })
const weighSpool = (input: WeighingInput) => weighSpoolFn({ data: input })
const updateSpool = (id: number, spool: SpoolInput) =>
  updateSpoolFn({ data: { id, spool } })
const archiveSpool = (id: number) => archiveSpoolFn({ data: { id } })
const restoreSpool = (id: number) => restoreSpoolFn({ data: { id } })

function Spools() {
  const data = Route.useLoaderData()
  return (
    <SpoolsScreen
      {...data}
      addSpool={addSpool}
      weighSpool={weighSpool}
      updateSpool={updateSpool}
      archiveSpool={archiveSpool}
      restoreSpool={restoreSpool}
    />
  )
}
