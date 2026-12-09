import { createFileRoute } from "@tanstack/react-router"

import { useCurrency } from "@/routes/-components/currency"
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
  const currency = useCurrency()
  return (
    <PrintersScreen
      // Its texts hold amounts written once, at mount: a new currency remounts it.
      key={currency}
      printers={printers}
      addPrinter={addPrinter}
      addWearPart={addWearPart}
      updateWearPart={updateWearPart}
      deleteWearPart={deleteWearPart}
    />
  )
}
