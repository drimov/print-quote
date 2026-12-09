import { createServerFn } from "@tanstack/react-start"

import { run } from "@/services/runtime"
import { addSpool, listSpools, weighSpool } from "@/services/spool.service"
import { spoolValidator, weighingValidator } from "@/services/spool.validator"

export const listSpoolsFn = createServerFn({ method: "GET" }).handler(() =>
  run(listSpools)
)

export const addSpoolFn = createServerFn({ method: "POST" })
  .validator(spoolValidator)
  .handler(({ data }) => run(addSpool(data)))

export const weighSpoolFn = createServerFn({ method: "POST" })
  .validator(weighingValidator)
  .handler(({ data }) => run(weighSpool(data)))
