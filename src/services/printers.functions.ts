import { createServerFn } from "@tanstack/react-start"

import { addPrinter, listPrinters } from "@/services/printers.service"
import { printerValidator } from "@/services/printers.validator"
import { run } from "@/services/runtime"

export const listPrintersFn = createServerFn({ method: "GET" }).handler(() =>
  run(listPrinters)
)

export const addPrinterFn = createServerFn({ method: "POST" })
  .validator(printerValidator)
  .handler(({ data }) => run(addPrinter(data)))
