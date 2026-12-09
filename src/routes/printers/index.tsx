import { createFileRoute } from "@tanstack/react-router"

import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import {
  addPrinterFn,
  addWearPartFn,
  deleteWearPartFn,
  listPrintersFn,
  updateWearPartFn
} from "@/services/printers.functions"
import type {
  NewPrinterInput,
  WearPartInput,
  WearPartUpdate
} from "@/services/printers.service"

export const Route = createFileRoute("/printers/")({
  loader: async () => ({ printers: await listPrintersFn() }),
  component: Printers
})

const addPrinter = (input: NewPrinterInput) => addPrinterFn({ data: input })
const addWearPart = (input: WearPartInput) => addWearPartFn({ data: input })
const updateWearPart = (input: WearPartUpdate) =>
  updateWearPartFn({ data: input })
const deleteWearPart = (input: { id: number }) =>
  deleteWearPartFn({ data: input })

function Printers() {
  const { printers } = Route.useLoaderData()
  return (
    <PrintersScreen
      printers={printers}
      addPrinter={addPrinter}
      addWearPart={addWearPart}
      updateWearPart={updateWearPart}
      deleteWearPart={deleteWearPart}
    />
  )
}
