import { eq, getColumns } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { settings } from "@/data/schema"

type SettingsColumns = Omit<typeof settings.$inferSelect, "id">
type Column = keyof SettingsColumns

// The columns of each group of the settings, saved together.
const fixedCostColumns = [
  "rentCents",
  "propertyTaxCents",
  "chargesCents",
  "insuranceCents",
  "softwareCents",
  "internetPhoneCents",
  "equipmentCents",
  "printMinutesPerMonth"
] as const satisfies Column[]
const laborRateColumns = [
  "laborRateDesignCents",
  "laborRateSlicerCents",
  "laborRateLaunchCents",
  "laborRateRemovalCents",
  "laborRateFinishingCents",
  "laborRateQualityCents"
] as const satisfies Column[]
const electricityColumns = [
  "kwhPriceTenThousandths",
  "consumablesCentsPerHour"
] as const satisfies Column[]
const failureRateColumns = [
  "failurePercentPla",
  "failurePercentPetg",
  "failurePercentAbsAsa",
  "failurePercentTpu"
] as const satisfies Column[]
const wearFactorColumns = [
  "wearFactorNormalHundredths",
  "wearFactorTpuHundredths",
  "wearFactorAbrasiveHundredths",
  "wearFactorGlowHundredths"
] as const satisfies Column[]
const printTimeColumns = ["roundPrintTimeUp"] as const satisfies Column[]
const quoteHeaderColumns = [
  "companyName",
  "companyAddress",
  "companySiret",
  "senderEmail",
  "companyPhone"
] as const satisfies Column[]
// The logo is saved on its own: a file, not a field of the header form.
const companyLogoColumns = [
  "companyLogo",
  "companyLogoMimeType"
] as const satisfies Column[]
const quoteDefaultColumns = [
  "minimumPriceCents",
  "depositPercent",
  "validityDays",
  "leadTimeBusinessDays",
  "legalNotice"
] as const satisfies Column[]
const currencyAndTimeZoneColumns = [
  "currency",
  "timeZone"
] as const satisfies Column[]
const quoteSettingsColumns = [
  ...quoteHeaderColumns,
  ...quoteDefaultColumns,
  ...currencyAndTimeZoneColumns
]
const productionColumns = [
  ...laborRateColumns,
  ...electricityColumns,
  ...failureRateColumns,
  ...wearFactorColumns,
  ...printTimeColumns
]

// The values of a saved group: none of its columns is null any more.
type Saved<C extends readonly Column[]> = {
  [P in C[number]]: NonNullable<SettingsColumns[P]>
}

export type FixedCosts = Saved<typeof fixedCostColumns>
export type LaborRates = Saved<typeof laborRateColumns>
export type Electricity = Saved<typeof electricityColumns>
export type FailureRates = Saved<typeof failureRateColumns>
export type WearFactors = Saved<typeof wearFactorColumns>
export type PrintTimeRounding = Saved<typeof printTimeColumns>
// Every field of the header is optional: an empty one stays null.
export type QuoteHeader = Pick<
  SettingsColumns,
  (typeof quoteHeaderColumns)[number]
>
// The legal notices are optional; the other defaults are required.
export type QuoteDefaults = Saved<
  Exclude<(typeof quoteDefaultColumns)[number], "legalNotice">[]
> &
  Pick<SettingsColumns, "legalNotice">
export type CurrencyAndTimeZone = Saved<typeof currencyAndTimeZoneColumns>

// The logo of the PDF header: its bytes and its type (image/png, image/jpeg).
export type CompanyLogo = { bytes: Buffer; mimeType: string }

// The production cost columns as stored: null while their group is not saved.
export type ProductionCosts = Pick<
  SettingsColumns,
  (typeof productionColumns)[number]
>

// The header, defaults, currency and time zone columns as stored: null while
// their group is not saved.
export type QuoteSettings = Pick<
  SettingsColumns,
  (typeof quoteSettingsColumns)[number]
>

// The settings are one row, always id 1.
const settingsId = 1

const pick = <C extends Column>(names: readonly C[]) => {
  const columns = getColumns(settings)
  return Object.fromEntries(names.map((name) => [name, columns[name]])) as {
    [P in C]: (typeof columns)[P]
  }
}

const readColumns = <C extends Column>(names: readonly C[]) =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db.select(pick(names)).from(settings).where(eq(settings.id, settingsId))
    )
    return rows[0] as Pick<SettingsColumns, C> | undefined
  })

export const getFixedCosts: Effect.Effect<
  FixedCosts | undefined,
  never,
  Database
> = Effect.map(readColumns(fixedCostColumns), (row) =>
  // The fixed costs are saved together: none is null once they are saved.
  row && fixedCostColumns.every((name) => row[name] !== null)
    ? (row as FixedCosts)
    : undefined
)

export const getProductionCosts: Effect.Effect<
  ProductionCosts | undefined,
  never,
  Database
> = readColumns(productionColumns)

export const getQuoteSettings: Effect.Effect<
  QuoteSettings | undefined,
  never,
  Database
> = readColumns(quoteSettingsColumns)

// Writes only the columns of one group: the other groups of the row keep their
// values. The first save of any group creates the row.
const saveGroup = <C extends Column>(
  names: readonly C[],
  values: Pick<SettingsColumns, C>
) =>
  Effect.gen(function* () {
    const db = yield* Database
    const set = Object.fromEntries(
      names.map((name) => [name, values[name]])
    ) as Partial<SettingsColumns>
    yield* Effect.promise(() =>
      db
        .insert(settings)
        .values({ id: settingsId, ...set })
        .onConflictDoUpdate({ target: settings.id, set })
    )
  })

export const saveFixedCosts = (
  fixedCosts: FixedCosts
): Effect.Effect<void, never, Database> =>
  saveGroup(fixedCostColumns, fixedCosts)

export const saveLaborRates = (
  laborRates: LaborRates
): Effect.Effect<void, never, Database> =>
  saveGroup(laborRateColumns, laborRates)

export const saveElectricity = (
  electricity: Electricity
): Effect.Effect<void, never, Database> =>
  saveGroup(electricityColumns, electricity)

export const saveFailureRates = (
  failureRates: FailureRates
): Effect.Effect<void, never, Database> =>
  saveGroup(failureRateColumns, failureRates)

export const saveWearFactors = (
  wearFactors: WearFactors
): Effect.Effect<void, never, Database> =>
  saveGroup(wearFactorColumns, wearFactors)

export const savePrintTimeRounding = (
  rounding: PrintTimeRounding
): Effect.Effect<void, never, Database> => saveGroup(printTimeColumns, rounding)

export const saveQuoteHeader = (
  header: QuoteHeader
): Effect.Effect<void, never, Database> => saveGroup(quoteHeaderColumns, header)

export const saveQuoteDefaults = (
  defaults: QuoteDefaults
): Effect.Effect<void, never, Database> =>
  saveGroup(quoteDefaultColumns, defaults)

export const saveCurrencyAndTimeZone = (
  currencyAndTimeZone: CurrencyAndTimeZone
): Effect.Effect<void, never, Database> =>
  saveGroup(currencyAndTimeZoneColumns, currencyAndTimeZone)

// The logo, undefined while none is saved.
export const getCompanyLogo: Effect.Effect<
  CompanyLogo | undefined,
  never,
  Database
> = Effect.map(readColumns(companyLogoColumns), (row) =>
  row?.companyLogo && row.companyLogoMimeType
    ? { bytes: row.companyLogo, mimeType: row.companyLogoMimeType }
    : undefined
)

// Saves the logo, replacing the one before.
export const saveCompanyLogo = (
  logo: CompanyLogo
): Effect.Effect<void, never, Database> =>
  saveGroup(companyLogoColumns, {
    companyLogo: logo.bytes,
    companyLogoMimeType: logo.mimeType
  })

export const removeCompanyLogo: Effect.Effect<void, never, Database> =
  saveGroup(companyLogoColumns, {
    companyLogo: null,
    companyLogoMimeType: null
  })
