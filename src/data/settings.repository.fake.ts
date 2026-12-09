import { Effect } from "effect"

import type * as Real from "@/data/settings.repository"

type Row = Partial<
  Real.FixedCosts &
    Real.ProductionCosts &
    Real.QuoteSettings & {
      companyLogo: Buffer | null
      companyLogoMimeType: string | null
    }
>

// In-memory settings row, for the tests only. A column never saved is absent.
let row: Row | undefined

export function resetSettingsFake(initial?: Row) {
  row = initial && { ...initial }
}

export function fakeSettingsRow() {
  return row && { ...row }
}

const save = (values: Row) =>
  Effect.sync(() => {
    row = { ...row, ...values }
  })

export const getFixedCosts: typeof Real.getFixedCosts = Effect.sync(() => {
  if (
    row?.rentCents === undefined ||
    row.propertyTaxCents === undefined ||
    row.chargesCents === undefined ||
    row.insuranceCents === undefined ||
    row.softwareCents === undefined ||
    row.internetPhoneCents === undefined ||
    row.equipmentCents === undefined ||
    row.printMinutesPerMonth === undefined
  )
    return undefined
  return {
    rentCents: row.rentCents,
    propertyTaxCents: row.propertyTaxCents,
    chargesCents: row.chargesCents,
    insuranceCents: row.insuranceCents,
    softwareCents: row.softwareCents,
    internetPhoneCents: row.internetPhoneCents,
    equipmentCents: row.equipmentCents,
    printMinutesPerMonth: row.printMinutesPerMonth
  }
})

export const getProductionCosts: typeof Real.getProductionCosts = Effect.sync(
  () =>
    row && {
      laborRateDesignCents: row.laborRateDesignCents ?? null,
      laborRateSlicerCents: row.laborRateSlicerCents ?? null,
      laborRateLaunchCents: row.laborRateLaunchCents ?? null,
      laborRateRemovalCents: row.laborRateRemovalCents ?? null,
      laborRateFinishingCents: row.laborRateFinishingCents ?? null,
      laborRateQualityCents: row.laborRateQualityCents ?? null,
      kwhPriceTenThousandths: row.kwhPriceTenThousandths ?? null,
      consumablesCentsPerHour: row.consumablesCentsPerHour ?? null,
      failurePercentPla: row.failurePercentPla ?? null,
      failurePercentPetg: row.failurePercentPetg ?? null,
      failurePercentAbsAsa: row.failurePercentAbsAsa ?? null,
      failurePercentTpu: row.failurePercentTpu ?? null,
      wearFactorNormalHundredths: row.wearFactorNormalHundredths ?? null,
      wearFactorTpuHundredths: row.wearFactorTpuHundredths ?? null,
      wearFactorAbrasiveHundredths: row.wearFactorAbrasiveHundredths ?? null,
      wearFactorGlowHundredths: row.wearFactorGlowHundredths ?? null,
      roundPrintTimeUp: row.roundPrintTimeUp ?? null
    }
)

export const saveFixedCosts: typeof Real.saveFixedCosts = save
export const saveLaborRates: typeof Real.saveLaborRates = save
export const saveElectricity: typeof Real.saveElectricity = save
export const saveFailureRates: typeof Real.saveFailureRates = save
export const saveWearFactors: typeof Real.saveWearFactors = save
export const savePrintTimeRounding: typeof Real.savePrintTimeRounding = save

export const getQuoteSettings: typeof Real.getQuoteSettings = Effect.sync(
  () =>
    row && {
      companyName: row.companyName ?? null,
      companyAddress: row.companyAddress ?? null,
      companySiret: row.companySiret ?? null,
      senderEmail: row.senderEmail ?? null,
      companyPhone: row.companyPhone ?? null,
      minimumPriceCents: row.minimumPriceCents ?? null,
      depositPercent: row.depositPercent ?? null,
      validityDays: row.validityDays ?? null,
      leadTimeBusinessDays: row.leadTimeBusinessDays ?? null,
      legalNotice: row.legalNotice ?? null,
      currency: row.currency ?? null,
      timeZone: row.timeZone ?? null
    }
)

export const saveQuoteHeader: typeof Real.saveQuoteHeader = save
export const saveQuoteDefaults: typeof Real.saveQuoteDefaults = save
export const saveCurrencyAndTimeZone: typeof Real.saveCurrencyAndTimeZone = save

export const getCompanyLogo: typeof Real.getCompanyLogo = Effect.sync(() =>
  row?.companyLogo && row.companyLogoMimeType
    ? { bytes: row.companyLogo, mimeType: row.companyLogoMimeType }
    : undefined
)

export const saveCompanyLogo: typeof Real.saveCompanyLogo = (logo) =>
  save({ companyLogo: logo.bytes, companyLogoMimeType: logo.mimeType })

export const removeCompanyLogo: typeof Real.removeCompanyLogo = save({
  companyLogo: null,
  companyLogoMimeType: null
})
