import { createServerFn } from "@tanstack/react-start"

import { run } from "@/services/runtime"
import {
  getFixedCosts,
  getProductionCosts,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveWearFactors
} from "@/services/settings.service"
import {
  electricityValidator,
  failureRatesValidator,
  fixedCostsValidator,
  laborRatesValidator,
  printTimeRoundingValidator,
  wearFactorsValidator
} from "@/services/settings.validator"

export const getFixedCostsFn = createServerFn({ method: "GET" }).handler(() =>
  run(getFixedCosts)
)

export const saveFixedCostsFn = createServerFn({ method: "POST" })
  .validator(fixedCostsValidator)
  .handler(({ data }) => run(saveFixedCosts(data)))

export const getProductionCostsFn = createServerFn({ method: "GET" }).handler(
  () => run(getProductionCosts)
)

export const saveLaborRatesFn = createServerFn({ method: "POST" })
  .validator(laborRatesValidator)
  .handler(({ data }) => run(saveLaborRates(data)))

export const saveElectricityFn = createServerFn({ method: "POST" })
  .validator(electricityValidator)
  .handler(({ data }) => run(saveElectricity(data)))

export const saveFailureRatesFn = createServerFn({ method: "POST" })
  .validator(failureRatesValidator)
  .handler(({ data }) => run(saveFailureRates(data)))

export const saveWearFactorsFn = createServerFn({ method: "POST" })
  .validator(wearFactorsValidator)
  .handler(({ data }) => run(saveWearFactors(data)))

export const savePrintTimeRoundingFn = createServerFn({ method: "POST" })
  .validator(printTimeRoundingValidator)
  .handler(({ data }) => run(savePrintTimeRounding(data)))
