import { createFileRoute } from "@tanstack/react-router"

import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import { addSpoolFn, listSpoolsFn } from "@/services/spool.functions"
import type { SpoolInput } from "@/services/spool.service"

export const Route = createFileRoute("/spools/")({
  loader: async () => ({ spools: await listSpoolsFn() }),
  component: Spools
})

const addSpool = (input: SpoolInput) => addSpoolFn({ data: input })

function Spools() {
  const { spools } = Route.useLoaderData()
  return <SpoolsScreen spools={spools} addSpool={addSpool} />
}
