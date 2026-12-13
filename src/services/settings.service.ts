import { Data, DateTime, Effect, Option } from "effect"

import {
  getCompanyLogo as readCompanyLogo,
  getFixedCosts as readFixedCosts,
  getProductionCosts as readProductionCosts,
  getQuoteSettings as readQuoteSettings,
  removeCompanyLogo as deleteCompanyLogo,
  saveCompanyLogo as writeCompanyLogo,
  saveCurrencyAndTimeZone as writeCurrencyAndTimeZone,
  saveElectricity as writeElectricity,
  saveFailureRates as writeFailureRates,
  saveFixedCosts as writeFixedCosts,
  saveLaborRates as writeLaborRates,
  savePrintTimeRounding as writePrintTimeRounding,
  saveQuoteDefaults as writeQuoteDefaults,
  saveQuoteHeader as writeQuoteHeader,
  saveWearFactors as writeWearFactors,
  type CompanyLogo,
  type CurrencyAndTimeZone,
  type Electricity,
  type FailureRates,
  type FixedCosts,
  type LaborRates,
  type PrintTimeRounding,
  type ProductionCosts,
  type QuoteDefaults,
  type QuoteHeader,
  type QuoteSettings,
  type WearFactors
} from "@/data/settings.repository"
import { formatShortDay } from "@/lib/format"
import { isReadableImage } from "@/lib/logo-image"
import { isLogoTooLarge, logoMimeType } from "@/services/settings.validator"

export type FixedCostsInput = FixedCosts
export type {
  CurrencyAndTimeZone,
  Electricity,
  FailureRates,
  LaborRates,
  PrintTimeRounding,
  QuoteDefaults,
  QuoteHeader,
  WearFactors
}

export type FixedCostsView = {
  values: FixedCostsInput
  totalCents: number
  perHourCents: number
}

const totalCents = (costs: FixedCostsInput) =>
  costs.rentCents +
  costs.propertyTaxCents +
  costs.chargesCents +
  costs.insuranceCents +
  costs.softwareCents +
  costs.internetPhoneCents +
  costs.equipmentCents

// Share of the monthly fixed costs carried by one print hour, to the cent.
// None without a monthly print time: nothing to spread the costs over.
export function fixedCostPerHourCents(
  costs: FixedCostsInput
): Option.Option<number> {
  if (costs.printMinutesPerMonth <= 0) return Option.none()
  return Option.some(
    Math.round((totalCents(costs) * 60) / costs.printMinutesPerMonth)
  )
}

export const getFixedCosts = Effect.map(
  readFixedCosts,
  (values): FixedCostsView | null => {
    if (!values) return null
    return Option.match(fixedCostPerHourCents(values), {
      onNone: () => null,
      onSome: (perHourCents) => ({
        values,
        totalCents: totalCents(values),
        perHourCents
      })
    })
  }
)

export const saveFixedCosts = (input: FixedCostsInput) => writeFixedCosts(input)

// The production cost groups, ready to show: a group never saved is null.
export type ProductionCostsView = {
  laborRates: LaborRates | null
  electricity: Electricity | null
  failureRates: FailureRates | null
  wearFactors: WearFactors
  roundPrintTimeUp: boolean
}

// A wear factor never entered is 1 (INTENT.md, Usure de la buse).
const defaultWearFactorHundredths = 100

// The values of a group once every one is set; null while the group is not saved.
function savedGroup<K extends keyof ProductionCosts>(
  costs: ProductionCosts | undefined,
  names: readonly K[]
) {
  const values = {} as { [P in K]: NonNullable<ProductionCosts[P]> }
  for (const name of names) {
    const value = costs?.[name]
    if (value === null || value === undefined) return null
    values[name] = value
  }
  return values
}

export function productionCostsView(
  costs: ProductionCosts | undefined
): ProductionCostsView {
  const wear = (value: number | null | undefined) =>
    value ?? defaultWearFactorHundredths
  return {
    laborRates: savedGroup(costs, [
      "laborRateDesignCents",
      "laborRateSlicerCents",
      "laborRateLaunchCents",
      "laborRateRemovalCents",
      "laborRateFinishingCents",
      "laborRateQualityCents"
    ]),
    electricity: savedGroup(costs, [
      "kwhPriceTenThousandths",
      "consumablesCentsPerHour"
    ]),
    failureRates: savedGroup(costs, [
      "failurePercentPla",
      "failurePercentPetg",
      "failurePercentAbsAsa",
      "failurePercentTpu"
    ]),
    wearFactors: {
      wearFactorNormalHundredths: wear(costs?.wearFactorNormalHundredths),
      wearFactorTpuHundredths: wear(costs?.wearFactorTpuHundredths),
      wearFactorAbrasiveHundredths: wear(costs?.wearFactorAbrasiveHundredths),
      wearFactorGlowHundredths: wear(costs?.wearFactorGlowHundredths)
    },
    roundPrintTimeUp: costs?.roundPrintTimeUp ?? false
  }
}

export const getProductionCosts = Effect.map(
  readProductionCosts,
  productionCostsView
)

export const saveLaborRates = (input: LaborRates) => writeLaborRates(input)
export const saveElectricity = (input: Electricity) => writeElectricity(input)
export const saveFailureRates = (input: FailureRates) =>
  writeFailureRates(input)
export const saveWearFactors = (input: WearFactors) => writeWearFactors(input)
export const savePrintTimeRounding = (input: PrintTimeRounding) =>
  writePrintTimeRounding(input)

// A value picked in a list, with the label shown for it.
export type Choice = { value: string; label: string }

// Every currency the runtime knows, by its French name and symbol, as on the
// prototype ("Euro (€)"), sorted by label.
export function currencyOptions(): Choice[] {
  // With the "code" fallback, a currency without a French name keeps its code.
  const names = new Intl.DisplayNames("fr", {
    type: "currency",
    fallback: "code"
  })
  return Intl.supportedValuesOf("currency")
    .map((code) => {
      const name = String(names.of(code))
      const symbol = new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: code
      })
        .formatToParts(0)
        .filter((part) => part.type === "currency")
        .map((part) => part.value)
        .join("")
      return {
        value: code,
        label: `${name.charAt(0).toLocaleUpperCase("fr")}${name.slice(1)} (${symbol})`
      }
    })
    .sort((a, b) => a.label.localeCompare(b.label, "fr"))
}

// Every time zone the runtime knows, by its IANA identifier.
export function timeZoneOptions(): Choice[] {
  return Intl.supportedValuesOf("timeZone").map((zone) => ({
    value: zone,
    label: zone
  }))
}

// Without a choice: the euro and Europe/Paris; a new quote valid 30 days
// (INTENT.md, Réglages).
const defaultCurrency = "EUR"
const defaultTimeZone = "Europe/Paris"
const defaultValidityDays = 30

// The defaults of a new quote, ready to show: a value never saved is null,
// but the validity, 30 days.
export type QuoteDefaultsView = {
  [K in keyof QuoteDefaults]: QuoteDefaults[K] | null
} & { validityDays: number }

export type QuoteSettingsView = {
  header: QuoteHeader
  defaults: QuoteDefaultsView
  currencyAndTimeZone: CurrencyAndTimeZone
  currencies: Choice[]
  timeZones: Choice[]
}

export function quoteSettingsView(
  saved: QuoteSettings | undefined
): QuoteSettingsView {
  return {
    header: {
      companyName: saved?.companyName ?? null,
      companyAddress: saved?.companyAddress ?? null,
      companySiret: saved?.companySiret ?? null,
      senderEmail: saved?.senderEmail ?? null,
      companyPhone: saved?.companyPhone ?? null
    },
    defaults: {
      minimumPriceCents: saved?.minimumPriceCents ?? null,
      depositPercent: saved?.depositPercent ?? null,
      validityDays: saved?.validityDays ?? defaultValidityDays,
      leadTimeBusinessDays: saved?.leadTimeBusinessDays ?? null,
      legalNotice: saved?.legalNotice ?? null
    },
    currencyAndTimeZone: {
      currency: saved?.currency ?? defaultCurrency,
      timeZone: saved?.timeZone ?? defaultTimeZone
    },
    currencies: currencyOptions(),
    timeZones: timeZoneOptions()
  }
}

export const getQuoteSettings = Effect.map(readQuoteSettings, quoteSettingsView)

// Shows the day of a moment in the time zone of the settings (INTENT.md):
// an archiving date, "10 déc.".
export const shownDay = Effect.map(
  getQuoteSettings,
  ({ currencyAndTimeZone: { timeZone } }) =>
    (moment: Date) =>
      formatShortDay(
        DateTime.formatIsoDate(
          DateTime.setZoneNamedUnsafe(DateTime.fromDateUnsafe(moment), timeZone)
        )
      )
)

// The currency of every amount shown.
export const getCurrency = Effect.map(
  readQuoteSettings,
  (saved) => saved?.currency ?? defaultCurrency
)

export const saveQuoteHeader = (input: QuoteHeader) => writeQuoteHeader(input)
export const saveQuoteDefaults = (input: QuoteDefaults) =>
  writeQuoteDefaults(input)
export const saveCurrencyAndTimeZone = (input: CurrencyAndTimeZone) =>
  writeCurrencyAndTimeZone(input)

// The logo is over 1 Mo.
export class LogoTooLarge extends Data.TaggedError("LogoTooLarge")<{}> {}

// The logo is neither a PNG nor a JPEG (an SVG among others), or does not
// decode as one (issue #227).
export class UnsupportedLogo extends Data.TaggedError("UnsupportedLogo")<{}> {}

// Saves the logo of the PDF header, replacing the one before: a PNG or a JPEG
// of 1 Mo at most, its type read from its bytes (INTENT.md, Réglages), that
// really decodes: a corrupted body would break the PDF.
export const saveCompanyLogo = (file: File) =>
  Effect.gen(function* () {
    if (isLogoTooLarge(file.size)) return yield* new LogoTooLarge()
    const bytes = Buffer.from(yield* Effect.promise(() => file.arrayBuffer()))
    const mimeType = logoMimeType(bytes)
    if (!mimeType) return yield* new UnsupportedLogo()
    if (!(yield* Effect.promise(() => isReadableImage(bytes, mimeType))))
      return yield* new UnsupportedLogo()
    yield* writeCompanyLogo({ bytes, mimeType })
  })

export const removeCompanyLogo = deleteCompanyLogo

// A logo as a data URL, shown as is by the settings, the PDF preview and the
// PDF file; null without a logo.
export const logoDataUrl = (logo: CompanyLogo | undefined) =>
  logo ? `data:${logo.mimeType};base64,${logo.bytes.toString("base64")}` : null

// A logo as a data URL for the PDF; null without a logo, or for one that does
// not decode, saved before the server checked it (issue #227): the PDF is
// then drawn without it instead of failing.
export const pdfLogoDataUrl = (logo: CompanyLogo | undefined) =>
  Effect.map(
    Effect.promise(async () =>
      logo ? isReadableImage(logo.bytes, logo.mimeType) : false
    ),
    (readable) => (readable ? logoDataUrl(logo) : null)
  )

// The logo of the settings, as a file: kept on a quote when it is sent.
export const getCompanyLogoFile = readCompanyLogo

// The logo of the settings, as a data URL; null without one.
export const getCompanyLogo = Effect.map(readCompanyLogo, logoDataUrl)

// The settings page: every panel's settings, read concurrently, so that the
// page loads in one request.
export const getSettingsPage = Effect.all(
  {
    fixedCosts: getFixedCosts,
    productionCosts: getProductionCosts,
    quoteSettings: getQuoteSettings,
    companyLogo: getCompanyLogo
  },
  { concurrency: "unbounded" }
)
