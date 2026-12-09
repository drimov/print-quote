import { createFileRoute } from "@tanstack/react-router"

import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import { addPrinterFn, listPrintersFn } from "@/services/printers.functions"
import type { PrinterInput } from "@/services/printers.service"

export const Route = createFileRoute("/printers/")({
  loader: async () => ({ printers: await listPrintersFn() }),
  component: Printers
})

const addPrinter = (input: PrinterInput) => addPrinterFn({ data: input })

function Printers() {
  const { printers } = Route.useLoaderData()
  return <PrintersScreen printers={printers} addPrinter={addPrinter} />
}
