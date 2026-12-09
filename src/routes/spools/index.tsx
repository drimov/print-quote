import { createFileRoute } from "@tanstack/react-router"

import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import {
  addSpoolFn,
  listSpoolsFn,
  weighSpoolFn
} from "@/services/spool.functions"
import type { SpoolInput, WeighingInput } from "@/services/spool.service"

export const Route = createFileRoute("/spools/")({
  loader: async () => ({ spools: await listSpoolsFn() }),
  component: Spools
})

const addSpool = (input: SpoolInput) => addSpoolFn({ data: input })
const weighSpool = (input: WeighingInput) => weighSpoolFn({ data: input })

function Spools() {
  const { spools } = Route.useLoaderData()
  return (
    <SpoolsScreen spools={spools} addSpool={addSpool} weighSpool={weighSpool} />
  )
}
