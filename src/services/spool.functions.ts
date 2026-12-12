import { createServerFn } from "@tanstack/react-start"

import { toResult } from "@/services/result"
import { run } from "@/services/runtime"
import {
  addSpool,
  archiveSpool,
  getSpoolsPage,
  restoreSpool,
  updateSpool,
  weighSpool
} from "@/services/spool.service"
import {
  spoolIdValidator,
  spoolValidator,
  updateSpoolValidator,
  weighingValidator
} from "@/services/spool.validator"

// The spools page, in one request.
export const getSpoolsPageFn = createServerFn({ method: "GET" }).handler(() =>
  run(getSpoolsPage)
)

export const addSpoolFn = createServerFn({ method: "POST" })
  .validator(spoolValidator)
  .handler(({ data }) => run(addSpool(data)))

export const updateSpoolFn = createServerFn({ method: "POST" })
  .validator(updateSpoolValidator)
  .handler(({ data }) => run(toResult(updateSpool(data.id, data.spool))))

export const archiveSpoolFn = createServerFn({ method: "POST" })
  .validator(spoolIdValidator)
  .handler(({ data }) => run(archiveSpool(data.id)))

export const restoreSpoolFn = createServerFn({ method: "POST" })
  .validator(spoolIdValidator)
  .handler(({ data }) => run(restoreSpool(data.id)))

export const weighSpoolFn = createServerFn({ method: "POST" })
  .validator(weighingValidator)
  .handler(({ data }) => run(weighSpool(data)))
