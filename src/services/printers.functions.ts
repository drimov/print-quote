import { createServerFn } from "@tanstack/react-start"

import {
  addPrinter,
  addWearPart,
  archivePrinter,
  deleteWearPart,
  getPrintersPage,
  replaceWearPart,
  restorePrinter,
  updatePrinter,
  updateWearPart
} from "@/services/printers.service"
import {
  newPrinterValidator,
  printerIdValidator,
  updatePrinterValidator,
  wearPartIdValidator,
  wearPartReplacementValidator,
  wearPartUpdateValidator,
  wearPartValidator
} from "@/services/printers.validator"
import { run } from "@/services/runtime"

// The printers page, in one request.
export const getPrintersPageFn = createServerFn({ method: "GET" }).handler(() =>
  run(getPrintersPage)
)

export const addPrinterFn = createServerFn({ method: "POST" })
  .validator(newPrinterValidator)
  .handler(({ data }) => run(addPrinter(data)))

export const updatePrinterFn = createServerFn({ method: "POST" })
  .validator(updatePrinterValidator)
  .handler(({ data }) => run(updatePrinter(data)))

export const archivePrinterFn = createServerFn({ method: "POST" })
  .validator(printerIdValidator)
  .handler(({ data }) => run(archivePrinter(data)))

export const restorePrinterFn = createServerFn({ method: "POST" })
  .validator(printerIdValidator)
  .handler(({ data }) => run(restorePrinter(data)))

export const addWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartValidator)
  .handler(({ data }) => run(addWearPart(data)))

export const updateWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartUpdateValidator)
  .handler(({ data }) => run(updateWearPart(data)))

export const deleteWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartIdValidator)
  .handler(({ data }) => run(deleteWearPart(data)))

export const replaceWearPartFn = createServerFn({ method: "POST" })
  .validator(wearPartReplacementValidator)
  .handler(({ data }) => run(replaceWearPart(data)))
