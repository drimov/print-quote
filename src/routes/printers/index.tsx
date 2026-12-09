import { createFileRoute } from "@tanstack/react-router"

import { useCurrency } from "@/routes/-components/currency"
import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import {
  addPrinterFn,
  addWearPartFn,
  archivePrinterFn,
  deleteWearPartFn,
  listArchivedPrintersFn,
  listPrintersFn,
  replaceWearPartFn,
  restorePrinterFn,
  updatePrinterFn,
  updateWearPartFn
} from "@/services/printers.functions"
import type {
  NewPrinterInput,
  PrinterUpdate,
  ReplacementInput,
  WearPartInput,
  WearPartUpdate
} from "@/services/printers.service"

export const Route = createFileRoute("/printers/")({
  loader: async () => {
    const [printers, archived] = await Promise.all([
      listPrintersFn(),
      listArchivedPrintersFn()
    ])
    return { printers, archived }
  },
  component: Printers
})

const addPrinter = (input: NewPrinterInput) => addPrinterFn({ data: input })
const updatePrinter = (input: PrinterUpdate) => updatePrinterFn({ data: input })
const archivePrinter = (input: { id: number }) =>
  archivePrinterFn({ data: input })
const restorePrinter = (input: { id: number }) =>
  restorePrinterFn({ data: input })
const addWearPart = (input: WearPartInput) => addWearPartFn({ data: input })
const updateWearPart = (input: WearPartUpdate) =>
  updateWearPartFn({ data: input })
const deleteWearPart = (input: { id: number }) =>
  deleteWearPartFn({ data: input })
const replaceWearPart = (input: ReplacementInput) =>
  replaceWearPartFn({ data: input })

function Printers() {
  const { printers, archived } = Route.useLoaderData()
  const currency = useCurrency()
  return (
    <PrintersScreen
      // Its texts hold amounts written once, at mount: a new currency remounts it.
      key={currency}
      printers={printers}
      archived={archived}
      addPrinter={addPrinter}
      updatePrinter={updatePrinter}
      archivePrinter={archivePrinter}
      restorePrinter={restorePrinter}
      addWearPart={addWearPart}
      updateWearPart={updateWearPart}
      deleteWearPart={deleteWearPart}
      replaceWearPart={replaceWearPart}
    />
  )
}
