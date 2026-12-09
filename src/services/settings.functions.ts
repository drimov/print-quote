import { createServerFn } from "@tanstack/react-start"

import { run } from "@/services/runtime"
import { getFixedCosts, saveFixedCosts } from "@/services/settings.service"
import { fixedCostsValidator } from "@/services/settings.validator"

export const getFixedCostsFn = createServerFn({ method: "GET" }).handler(() =>
  run(getFixedCosts)
)

export const saveFixedCostsFn = createServerFn({ method: "POST" })
  .validator(fixedCostsValidator)
  .handler(({ data }) => run(saveFixedCosts(data)))
