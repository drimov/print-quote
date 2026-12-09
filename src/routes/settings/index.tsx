import { createFileRoute } from "@tanstack/react-router"

import type { SaveProductionCosts } from "@/routes/settings/-components/production-costs-panels"
import type { SaveQuoteSettings } from "@/routes/settings/-components/quote-settings-panels"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import {
  getCompanyLogoFn,
  getFixedCostsFn,
  getProductionCostsFn,
  getQuoteSettingsFn,
  removeCompanyLogoFn,
  saveCompanyLogoFn,
  saveCurrencyAndTimeZoneFn,
  saveElectricityFn,
  saveFailureRatesFn,
  saveFixedCostsFn,
  saveLaborRatesFn,
  savePrintTimeRoundingFn,
  saveQuoteDefaultsFn,
  saveQuoteHeaderFn,
  saveWearFactorsFn
} from "@/services/settings.functions"
import type { FixedCostsInput } from "@/services/settings.service"

export const Route = createFileRoute("/settings/")({
  loader: async () => {
    const [fixedCosts, productionCosts, quoteSettings, companyLogo] =
      await Promise.all([
        getFixedCostsFn(),
        getProductionCostsFn(),
        getQuoteSettingsFn(),
        getCompanyLogoFn()
      ])
    return { fixedCosts, productionCosts, quoteSettings, companyLogo }
  },
  component: Settings
})

const saveFixedCosts = (input: FixedCostsInput) =>
  saveFixedCostsFn({ data: input })

const saveProductionCosts: SaveProductionCosts = {
  laborRates: (data) => saveLaborRatesFn({ data }),
  electricity: (data) => saveElectricityFn({ data }),
  failureRates: (data) => saveFailureRatesFn({ data }),
  wearFactors: (data) => saveWearFactorsFn({ data }),
  printTimeRounding: (data) => savePrintTimeRoundingFn({ data })
}

const saveQuoteSettings: SaveQuoteSettings = {
  header: (data) => saveQuoteHeaderFn({ data }),
  defaults: (data) => saveQuoteDefaultsFn({ data }),
  currencyAndTimeZone: (data) => saveCurrencyAndTimeZoneFn({ data }),
  logo: (data) => saveCompanyLogoFn({ data }),
  removeLogo: () => removeCompanyLogoFn()
}

function Settings() {
  const data = Route.useLoaderData()
  return (
    <SettingsScreen
      {...data}
      saveFixedCosts={saveFixedCosts}
      saveProductionCosts={saveProductionCosts}
      saveQuoteSettings={saveQuoteSettings}
    />
  )
}
