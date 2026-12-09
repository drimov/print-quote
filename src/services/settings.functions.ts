import { createServerFn } from "@tanstack/react-start"

import { run } from "@/services/runtime"
import {
  getCurrency,
  getFixedCosts,
  getProductionCosts,
  getQuoteSettings,
  saveCurrencyAndTimeZone,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveQuoteDefaults,
  saveQuoteHeader,
  saveWearFactors
} from "@/services/settings.service"
import {
  currencyAndTimeZoneValidator,
  electricityValidator,
  failureRatesValidator,
  fixedCostsValidator,
  laborRatesValidator,
  printTimeRoundingValidator,
  quoteDefaultsValidator,
  quoteHeaderValidator,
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

export const getQuoteSettingsFn = createServerFn({ method: "GET" }).handler(
  () => run(getQuoteSettings)
)

// The currency of every amount shown, loaded once by the root route.
export const getCurrencyFn = createServerFn({ method: "GET" }).handler(() =>
  run(getCurrency)
)

export const saveQuoteHeaderFn = createServerFn({ method: "POST" })
  .validator(quoteHeaderValidator)
  .handler(({ data }) => run(saveQuoteHeader(data)))

export const saveQuoteDefaultsFn = createServerFn({ method: "POST" })
  .validator(quoteDefaultsValidator)
  .handler(({ data }) => run(saveQuoteDefaults(data)))

export const saveCurrencyAndTimeZoneFn = createServerFn({ method: "POST" })
  .validator(currencyAndTimeZoneValidator)
  .handler(({ data }) => run(saveCurrencyAndTimeZone(data)))
