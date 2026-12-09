import { createServerFn } from "@tanstack/react-start"

import {
  addPrinter,
  addWearPart,
  deleteWearPart,
  listPrinters,
  updateWearPart
} from "@/services/printers.service"
import {
  newPrinterValidator,
  wearPartIdValidator,
  wearPartUpdateValidator,
  wearPartValidator
} from "@/services/printers.validator"
import { run } from "@/services/runtime"

export const listPrintersFn = createServerFn({ method: "GET" }).handler(() =>
  run(listPrinters)
)

export const addPrinterFn = createServerFn({ method: "POST" })
  .validator(newPrinterValidator)
  .handler(({ data }) => run(addPrinter(data)))

export const addWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartValidator)
  .handler(({ data }) => run(addWearPart(data)))

export const updateWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartUpdateValidator)
  .handler(({ data }) => run(updateWearPart(data)))

export const deleteWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartIdValidator)
  .handler(({ data }) => run(deleteWearPart(data)))
