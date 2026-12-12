import { Data, DateTime, Effect, Option } from "effect"

import { listProducts as readProducts } from "@/data/products.repository"
import {
  addQuote,
  addQuoteLine as insertQuoteLine,
  cancelExpiredQuotes,
  deleteDraftQuote,
  getQuote as readQuote,
  getQuoteDay,
  listClientQuotes as readClientQuotes,
  listQuotes as readQuotes,
  markQuoteDecided,
  updateQuoteAdjustments,
  updateQuoteDetails,
  updateQuoteLine,
  replaceSentQuote,
  repriceQuoteLines,
  type NewQuoteLine,
  type Quote,
  type QuoteDecision,
  type QuoteAdjustments,
  type QuoteLine,
  type QuoteWithLines,
  type SentPdfHeader
} from "@/data/quotes.repository"
import type { QuoteStatus } from "@/data/schema"
import { getSlicedFile, type SlicedFile } from "@/data/sliced-file.repository"
import {
  listArchivedSpools as readArchivedSpools,
  type Spool
} from "@/data/spool.repository"
import {
  getClient,
  listArchivedClients,
  listClients,
  type ClientRow
} from "@/services/clients.service"
import {
  hourlyWearCents,
  listArchivedPrinters,
  listPrinters,
  listQuotablePrinters
} from "@/services/printers.service"
import { listProducts } from "@/services/products.service"
import { defaultMinutes } from "@/services/products.validator"
import type {
  LaborMinutesFields,
  NewProductQuoteFields,
  NewProductQuoteLineFields,
  NewQuoteFields,
  NewQuoteLineFields,
  QuoteDetailsFields,
  QuoteLineChangesFields
} from "@/services/quotes.validator"
import {
  getFixedCosts,
  getProductionCosts,
  getQuoteSettings,
  type FailureRates,
  type WearFactors
} from "@/services/settings.service"
import { filamentHundredthsGrams } from "@/services/sliced-file.service"
import {
  ArchivedSpool,
  filamentReference,
  listSpools,
  referenceKey,
  type SpoolView
} from "@/services/spool.service"

export type LaborStep =
  | "design"
  | "slicer"
  | "launch"
  | "removal"
  | "finishing"
  | "quality"
// How often a labor step counts: once per batch, on each plate, on each piece.
export type LaborUnit = "batch" | "plate" | "piece"
export type CostItem =
  | "filament"
  | "electricity"
  | "machineWear"
  | "failures"
  | "consumables"
  | "fixedCosts"
  | "labor"
  | "otherCosts"

// A labor step of a line: its minutes for one unit, its minutes in all (× the
// plates or the pieces), its hourly rate and its amount, in cents.
export type LaborStepView = {
  step: LaborStep
  minutesPerUnit: number
  minutes: number
  rateCents: number
  amountCents: number
}

// A quote line ready to show: its piece, its cost price item by item, its
// labor step by step, grouped by unit, and its prices. Amounts in cents.
export type QuoteLineView = {
  id: number
  name: string
  quantity: number
  realMarginPercent: number
  spoolId: number
  spoolName: string
  printerId: number
  printerModel: string
  // The filament counted, in whole grams.
  filamentGrams: number
  plates: number
  // Time of one plate, to the minute.
  plateMinutes: number
  // Print time of the line: plates × time of one plate.
  printSeconds: number
  // The line was made from a product of the catalog.
  fromProduct: boolean
  // The minutes of a one-off part are typed on a draft; a product's are
  // shown, changed on the product.
  laborEditable: boolean
  otherCostsCents: number
  costs: { item: CostItem; amountCents: number }[]
  laborGroups: { unit: LaborUnit; steps: LaborStepView[] }[]
  laborMinutes: number
  costPriceCents: number
  salePriceCents: number
  unitPriceCents: number
}

// What a quote brings in (INTENT.md, Devis), in cents; the rush surcharge and
// the discount as amounts, so that subtotal + rush surcharge − discount is the
// total before the minimum price. No real margin without
// a total, no hourly earnings without time spent.
export type QuoteFigures = {
  // Sum of the lines' prices, before the adjustments.
  subtotalCents: number
  rushSurchargeCents: number
  discountCents: number
  // The total is the quote's minimum price.
  minimumPriceApplied: boolean
  totalCents: number
  costPriceCents: number
  netProfitCents: number
  realMarginPercent: number | null
  depositCents: number
  balanceCents: number
  timeSpentMinutes: number
  hourlyEarningsCents: number | null
}

// A quote ready to show. Dates are calendar days ("2026-12-09").
export type QuoteView = QuoteFigures & {
  // The id of the quote (the server reads its sent logo with it).
  quoteId: number
  quoteNumber: string
  status: QuoteStatus
  clientId: number
  clientName: string
  clientEmail: string
  clientAddress: string | null
  subject: string
  issuedOn: string
  validUntil: string
  validityDays: number
  depositPercent: number
  leadTimeBusinessDays: number
  rushSurchargePercent: number
  discountPercent: number
  // Taken from the settings when the quote was created.
  minimumPriceCents: number
  lines: QuoteLineView[]
  // The references whose stock is short for the quote.
  stockShortages: StockShortage[]
  // A quote modified after it was sent: the day it was cancelled and the
  // number of the draft that replaces it; null for any other quote.
  replacement: QuoteReplacement | null
  // A draft whose lines, priced again now, would change (« Réglages modifiés
  // », story 30); never for a quote that is no longer a draft.
  settingsChanged: boolean
  // The header and legal notices kept when the quote was sent; null for a
  // draft, or a quote sent before they were kept.
  sentPdfHeader: SentPdfHeader | null
}

// A filament reference short for a quote: the filament its lines count and the
// weight left on its spools, in whole grams.
export type StockShortage = {
  spoolName: string
  neededGrams: number
  remainingGrams: number
}

// A line as the stock sees it: the spool of its reference and the filament
// it counts.
export type LineNeed = Pick<
  QuoteLine,
  "spoolName" | "filamentHundredthsGrams"
> & { spool: Pick<Spool, "material" | "brand" | "color"> }

// The references the stock lacks filament for (INTENT.md, Bobine): for each
// one, the filament its lines count against the weight left on its spools in
// stock.
export function stockShortages(
  lines: readonly LineNeed[],
  stock: readonly SpoolView[]
): StockShortage[] {
  const needs = new Map<string, LineNeed>()
  for (const line of lines) {
    const key = referenceKey(line.spool)
    const need = needs.get(key)
    needs.set(
      key,
      need
        ? {
            ...need,
            filamentHundredthsGrams:
              need.filamentHundredthsGrams + line.filamentHundredthsGrams
          }
        : line
    )
  }
  return [...needs.values()].flatMap((need) => {
    const { remainingGrams } = filamentReference(need.spool, stock)
    return need.filamentHundredthsGrams > remainingGrams * 100
      ? [
          {
            spoolName: need.spoolName,
            // Rounded up: a need shown equal to the stock would not be short.
            neededGrams: Math.ceil(need.filamentHundredthsGrams / 100),
            remainingGrams
          }
        ]
      : []
  })
}

// Only a quote still to be printed is checked against the stock; the prints
// of an accepted quote are deducted from it (story 31).
const stockChecked: readonly QuoteStatus[] = ["draft", "sent"]

// The stock shortages of a quote, on the stock of the moment. A line's
// reference is read on its spool, even archived since.
const quoteStockShortages = (quote: QuoteWithLines) =>
  Effect.gen(function* () {
    if (!stockChecked.includes(quote.status)) return []
    const stock = yield* listSpools
    const spools = [...stock, ...(yield* readArchivedSpools)]
    const lines = yield* Effect.forEach(quote.lines, (line) =>
      Effect.map(
        found(
          spools.find((spool) => spool.id === line.spoolId),
          "spool"
        ),
        (spool): LineNeed => ({ ...line, spool })
      )
    )
    return stockShortages(lines, stock)
  })

// What a line is calculated from: its G-code, the rates of its spool and
// printer (as the tool shows them, to the cent; the hourly wear with the
// filament's wear factor), the rates of the settings (the failure rate of the
// spool's material, the print time rounded up or not) and the quantity.
export type LineInputs = {
  file: Pick<
    SlicedFile,
    | "filamentHundredthsGrams"
    | "filamentHundredthsCm3"
    | "densityThousandths"
    | "copies"
    | "printSeconds"
  >
  spool: { densityThousandths: number | null; pricePerKgCents: number }
  printer: {
    powerWatts: number
    preheatMinutes: number
    hourlyDepreciationCents: number
    hourlyWearCents: number
  }
  costs: {
    kwhPriceTenThousandths: number
    consumablesCentsPerHour: number
    fixedCostPerHourCents: number
    failurePercent: number
    roundPrintTimeUp: boolean
  }
  quantity: number
}

// What a line keeps of its calculation: the filament counted (hundredths of
// g), the plates, the time of one plate as counted (seconds) and each cost, in
// cents.
export type LineCalculation = {
  filamentHundredthsGrams: number
  plates: number
  plateSeconds: number
  filamentCents: number
  electricityCents: number
  machineWearCents: number
  consumablesCents: number
  fixedCostsCents: number
  failuresCents: number
}

// "2026-12-09", 1 → "D-20261209-01" (INTENT.md, Devis).
export function formatQuoteNumber(issuedOn: string, dayNumber: number) {
  return `D-${issuedOn.replaceAll("-", "")}-${String(dayNumber).padStart(2, "0")}`
}

// "D-20261209-01" → the day and the rank; undefined when the number is
// malformed or its day does not exist.
export function parseQuoteNumber(
  number: string
): { issuedOn: string; dayNumber: number } | undefined {
  const match = /^D-(\d{4})(\d{2})(\d{2})-(\d{2,4})$/.exec(number)
  if (!match) return undefined
  const issuedOn = `${match[1]}-${match[2]}-${match[3]}`
  const day = DateTime.make(`${issuedOn}T00:00:00Z`)
  if (Option.isNone(day) || DateTime.formatIsoDateUtc(day.value) !== issuedOn)
    return undefined
  return { issuedOn, dayNumber: Number(match[4]) }
}

// Sale price = cost price / (1 − real margin), to the cent. The margin is at
// most 95 %: never a division by 0.
export function salePriceCents(
  costPriceCents: number,
  realMarginPercent: number
) {
  return Math.round((costPriceCents * 100) / (100 - realMarginPercent))
}

const secondsPerHour = 3600

// The words of a material, in upper case: "PETG-CF" → ["PETG", "CF"].
const materialWords = (material: string) =>
  material
    .toUpperCase()
    .split(/[^A-Z0-9]+/u)
    .filter(Boolean)

// The failure rate of a material, from the four of the settings by its first
// word ("PLA+" and "PLA-CF" fail as PLA). Another material, or failure rates
// never saved, count 0 %.
export function failurePercent(
  material: string,
  rates: FailureRates | null
): number {
  if (!rates) return 0
  switch (materialWords(material)[0]) {
    case "PLA":
      return rates.failurePercentPla
    case "PETG":
      return rates.failurePercentPetg
    case "ABS":
    case "ASA":
      return rates.failurePercentAbsAsa
    case "TPU":
      return rates.failurePercentTpu
    default:
      return 0
  }
}

const glow = /glow|phospho|lumin/iu

// The nozzle wear factor of a filament, in hundredths: abrasive with carbon or
// glass fibers (CF, GF), then glow in the dark (by its material or its color
// name), then TPU, normal otherwise.
export function wearFactorHundredths(
  spool: { material: string; colorName: string },
  factors: WearFactors
): number {
  const words = materialWords(spool.material)
  if (words.includes("CF") || words.includes("GF"))
    return factors.wearFactorAbrasiveHundredths
  if (glow.test(spool.material) || glow.test(spool.colorName))
    return factors.wearFactorGlowHundredths
  if (words[0] === "TPU") return factors.wearFactorTpuHundredths
  return factors.wearFactorNormalHundredths
}

// The line's cost items that depend on its G-code, spool, printer and the
// settings (INTENT.md, Ligne de devis), each rounded to the cent. The time of
// a plate is rounded up to the hour when the settings ask for it; the preheat
// counts in the electricity, on each plate; the failures add, to filament,
// electricity and machine wear, × (1 / (1 − failure rate) − 1).
export function calculateLine({
  file,
  spool,
  printer,
  costs,
  quantity
}: LineInputs): LineCalculation {
  const plates = Math.ceil(quantity / file.copies)
  const plateSeconds = costs.roundPrintTimeUp
    ? Math.ceil(file.printSeconds / secondsPerHour) * secondsPerHour
    : file.printSeconds
  const printSeconds = plates * plateSeconds
  // The plate's filament, from the volume for a spool of another density.
  const plateGrams = filamentHundredthsGrams(file, spool.densityThousandths)
  // Weight of one piece × quantity, in hundredths of g.
  const lineGrams = (plateGrams * quantity) / file.copies
  const perHour = (centsPerHour: number) =>
    Math.round((printSeconds * centsPerHour) / secondsPerHour)
  // grams / 1000 × price per kg.
  const filamentCents = Math.round(
    (lineGrams * spool.pricePerKgCents) / 100_000
  )
  // plates × power (kW) × (time of a plate + preheat) (h) × kWh price (cents).
  const electricityCents = Math.round(
    (plates *
      printer.powerWatts *
      (plateSeconds + printer.preheatMinutes * 60) *
      costs.kwhPriceTenThousandths) /
      (1000 * secondsPerHour * 100)
  )
  const machineWearCents = perHour(
    printer.hourlyDepreciationCents + printer.hourlyWearCents
  )
  // × (1 / (1 − rate) − 1) = × rate / (1 − rate); the rate is at most 99 %.
  const failuresCents = Math.round(
    ((filamentCents + electricityCents + machineWearCents) *
      costs.failurePercent) /
      (100 - costs.failurePercent)
  )
  return {
    filamentHundredthsGrams: Math.round(lineGrams),
    plates,
    plateSeconds,
    filamentCents,
    electricityCents,
    machineWearCents,
    consumablesCents: perHour(costs.consumablesCentsPerHour),
    fixedCostsCents: perHour(costs.fixedCostPerHourCents),
    failuresCents
  }
}

// The labor steps, their unit and their columns on the line.
const laborSteps = [
  ["design", "batch", "designMinutes", "laborRateDesignCents"],
  ["slicer", "batch", "slicerMinutes", "laborRateSlicerCents"],
  ["launch", "plate", "launchMinutes", "laborRateLaunchCents"],
  ["removal", "piece", "removalMinutes", "laborRateRemovalCents"],
  ["finishing", "piece", "finishingMinutes", "laborRateFinishingCents"],
  ["quality", "piece", "qualityMinutes", "laborRateQualityCents"]
] as const

const laborUnits: readonly LaborUnit[] = ["batch", "plate", "piece"]

// A line ready to show, from what it kept of its calculation.
export function lineView(line: QuoteLine, status: QuoteStatus): QuoteLineView {
  const count: Record<LaborUnit, number> = {
    batch: 1,
    plate: line.plates,
    piece: line.quantity
  }
  const steps = laborSteps.map(([step, unit, minutesColumn, rateColumn]) => {
    const minutes = line[minutesColumn] * count[unit]
    const rateCents = line[rateColumn]
    return {
      unit,
      view: {
        step,
        minutesPerUnit: line[minutesColumn],
        minutes,
        rateCents,
        amountCents: Math.round((minutes * rateCents) / 60)
      }
    }
  })
  const laborCents = steps.reduce((sum, { view }) => sum + view.amountCents, 0)
  const costs: { item: CostItem; amountCents: number }[] = [
    { item: "filament", amountCents: line.filamentCents },
    { item: "electricity", amountCents: line.electricityCents },
    { item: "machineWear", amountCents: line.machineWearCents },
    { item: "failures", amountCents: line.failuresCents },
    { item: "consumables", amountCents: line.consumablesCents },
    { item: "fixedCosts", amountCents: line.fixedCostsCents },
    { item: "labor", amountCents: laborCents },
    { item: "otherCosts", amountCents: line.otherCostsCents }
  ]
  const costPriceCents = costs.reduce((sum, cost) => sum + cost.amountCents, 0)
  const salePrice = salePriceCents(costPriceCents, line.realMarginPercent)
  return {
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    realMarginPercent: line.realMarginPercent,
    spoolId: line.spoolId,
    spoolName: line.spoolName,
    printerId: line.printerId,
    printerModel: line.printerModel,
    filamentGrams: Math.round(line.filamentHundredthsGrams / 100),
    plates: line.plates,
    plateMinutes: Math.round(line.plateSeconds / 60),
    printSeconds: line.plates * line.plateSeconds,
    fromProduct: line.productId !== null,
    laborEditable: status === "draft" && line.productId === null,
    otherCostsCents: line.otherCostsCents,
    costs,
    laborGroups: laborUnits.map((unit) => ({
      unit,
      steps: steps.filter((step) => step.unit === unit).map(({ view }) => view)
    })),
    laborMinutes: steps.reduce((sum, { view }) => sum + view.minutes, 0),
    costPriceCents,
    salePriceCents: salePrice,
    unitPriceCents: Math.round(salePrice / line.quantity)
  }
}

// What the total of a quote is adjusted with: whole percentages, the minimum
// price in cents.
export type TotalAdjustments = {
  rushSurchargePercent: number
  discountPercent: number
  depositPercent: number
  minimumPriceCents: number
}

// Total HT = max(sum of the lines' prices × (1 + rush surcharge) × (1 −
// discount), minimum price), rounded once to the cent; net profit, real
// margin, deposit and balance from it; time spent = print time + labor, hourly
// earnings = net profit / time spent.
export function quoteFigures(
  lines: readonly Pick<
    QuoteLineView,
    "salePriceCents" | "costPriceCents" | "printSeconds" | "laborMinutes"
  >[],
  {
    rushSurchargePercent,
    discountPercent,
    depositPercent,
    minimumPriceCents
  }: TotalAdjustments
): QuoteFigures {
  const sum = (value: (line: (typeof lines)[number]) => number) =>
    lines.reduce((total, line) => total + value(line), 0)
  const subtotalCents = sum((line) => line.salePriceCents)
  const rushedCents = Math.round(
    (subtotalCents * (100 + rushSurchargePercent)) / 100
  )
  const adjustedCents = Math.round(
    (subtotalCents * (100 + rushSurchargePercent) * (100 - discountPercent)) /
      10_000
  )
  const minimumPriceApplied = adjustedCents < minimumPriceCents
  const totalCents = minimumPriceApplied ? minimumPriceCents : adjustedCents
  const costPriceCents = sum((line) => line.costPriceCents)
  const netProfitCents = totalCents - costPriceCents
  const timeSpentSeconds = sum(
    (line) => line.printSeconds + line.laborMinutes * 60
  )
  const depositCents = Math.round((totalCents * depositPercent) / 100)
  return {
    subtotalCents,
    rushSurchargeCents: rushedCents - subtotalCents,
    discountCents: rushedCents - adjustedCents,
    minimumPriceApplied,
    totalCents,
    costPriceCents,
    netProfitCents,
    realMarginPercent:
      totalCents === 0 ? null : Math.round((netProfitCents * 100) / totalCents),
    depositCents,
    balanceCents: totalCents - depositCents,
    timeSpentMinutes: Math.round(timeSpentSeconds / 60),
    hourlyEarningsCents:
      timeSpentSeconds === 0
        ? null
        : Math.round((netProfitCents * secondsPerHour) / timeSpentSeconds)
  }
}

// A row the screen sent the id of: an unknown one is a bug, not a user error.
const found = <A>(value: A | null | undefined, what: string) =>
  value === null || value === undefined
    ? Effect.die(`No ${what}`)
    : Effect.succeed(value)

// The spool has no price per kg: its net weight is missing.
export class MissingSpoolPrice extends Data.TaggedError(
  "MissingSpoolPrice"
)<{}> {}

// The printer has no hourly rate: a lifetime is missing.
export class MissingPrinterRate extends Data.TaggedError(
  "MissingPrinterRate"
)<{}> {}

// The printer chosen for a line is archived: another one in service is needed.
export class ArchivedPrinter extends Data.TaggedError("ArchivedPrinter")<{}> {}

// The labor minutes of each step, as a line keeps them.
type LaborMinutes = Pick<QuoteLine, (typeof laborSteps)[number][2]>

// The product of the catalog a line is made from, and its minutes.
type LineProduct = { id: number; minutes: LaborMinutes }

// A line priced from its G-code, spool and printer, with the settings of the
// moment (INTENT.md, Cycle de vie): what it keeps of its calculation, the
// name of its spool, the model of its printer and the labor rates. A setting
// never saved counts 0.
const priceLine = ({
  slicedFileId,
  spoolId,
  printerId,
  quantity
}: {
  slicedFileId: number
  spoolId: number
  printerId: number
  quantity: number
}) =>
  Effect.gen(function* () {
    const file = yield* found(yield* getSlicedFile(slicedFileId), "sliced file")
    const stock = yield* listSpools
    const inStock = stock.find((each) => each.id === spoolId)
    if (!inStock && (yield* readArchivedSpools).some((e) => e.id === spoolId))
      return yield* new ArchivedSpool()
    const spool = yield* found(inStock, "spool")
    // The price per kg of the last spool bought of its reference.
    const pricePerKgCents = filamentReference(spool, stock).pricePerKgCents
    if (pricePerKgCents === null) return yield* new MissingSpoolPrice()
    const inService = (yield* listPrinters).find(
      (each) => each.id === printerId
    )
    if (
      !inService &&
      (yield* listArchivedPrinters).some((each) => each.id === printerId)
    )
      return yield* new ArchivedPrinter()
    const printer = yield* found(inService, "printer")
    // A missing lifetime leaves the printer without a rate (#155).
    const hourlyDepreciationCents = printer.hourlyDepreciationCents
    if (hourlyDepreciationCents === null || printer.hourlyWearCents === null)
      return yield* new MissingPrinterRate()
    const production = yield* getProductionCosts
    // The printer's wear, its nozzle worn as the spool's filament wears it,
    // over the lifetimes it shows.
    const hourlyWear = yield* Effect.orDie(
      hourlyWearCents(
        printer.wearParts.map((part) => ({
          name: part.name,
          priceCents: part.priceCents,
          lifetimeMinutes: part.shownLifetimeMinutes
        })),
        wearFactorHundredths(spool, production.wearFactors)
      )
    )
    const fixedCosts = yield* getFixedCosts
    const rates = production.laborRates
    const calculation = calculateLine({
      file,
      spool: { densityThousandths: spool.densityThousandths, pricePerKgCents },
      printer: {
        powerWatts: printer.powerWatts,
        preheatMinutes: printer.preheatMinutes,
        hourlyDepreciationCents,
        hourlyWearCents: hourlyWear
      },
      costs: {
        kwhPriceTenThousandths:
          production.electricity?.kwhPriceTenThousandths ?? 0,
        consumablesCentsPerHour:
          production.electricity?.consumablesCentsPerHour ?? 0,
        fixedCostPerHourCents: fixedCosts?.perHourCents ?? 0,
        failurePercent: failurePercent(spool.material, production.failureRates),
        roundPrintTimeUp: production.roundPrintTimeUp
      },
      quantity
    })
    return {
      spoolName: spool.name,
      printerModel: printer.model,
      ...calculation,
      laborRateDesignCents: rates?.laborRateDesignCents ?? 0,
      laborRateSlicerCents: rates?.laborRateSlicerCents ?? 0,
      laborRateLaunchCents: rates?.laborRateLaunchCents ?? 0,
      laborRateRemovalCents: rates?.laborRateRemovalCents ?? 0,
      laborRateFinishingCents: rates?.laborRateFinishingCents ?? 0,
      laborRateQualityCents: rates?.laborRateQualityCents ?? 0
    }
  })

// A new line of a one-off part, or of a product of the catalog with its
// minutes, priced with the settings of the moment: the prefilled minutes for a
// one-off part, no other costs.
const newLine = (input: NewQuoteLineFields, product?: LineProduct) =>
  Effect.map(priceLine(input), (priced): NewQuoteLine => ({
    slicedFileId: input.slicedFileId,
    spoolId: input.spoolId,
    printerId: input.printerId,
    name: input.name,
    quantity: input.quantity,
    realMarginPercent: input.realMarginPercent,
    productId: product?.id ?? null,
    ...(product?.minutes ?? defaultMinutes),
    otherCostsCents: 0,
    ...priced
  }))

// Creates a draft quote for a one-off part, or for a product of the catalog
// with its minutes, calculated with the settings of the moment (INTENT.md,
// Cycle de vie), numbered on the day of the settings' time zone; gives back
// its number. A setting never saved counts 0.
export const createQuote = (input: NewQuoteFields, product?: LineProduct) =>
  Effect.gen(function* () {
    yield* found(yield* getClient(input.clientId), "client")
    const line = yield* newLine(input, product)
    const quoteSettings = yield* getQuoteSettings
    const now = yield* DateTime.now
    const issuedOn = DateTime.formatIsoDate(
      DateTime.setZoneNamedUnsafe(
        now,
        quoteSettings.currencyAndTimeZone.timeZone
      )
    )
    const dayNumber = yield* addQuote(
      {
        issuedOn,
        clientId: input.clientId,
        subject: input.subject,
        validityDays: quoteSettings.defaults.validityDays,
        depositPercent: quoteSettings.defaults.depositPercent ?? 0,
        leadTimeBusinessDays: quoteSettings.defaults.leadTimeBusinessDays ?? 0,
        rushSurchargePercent: 0,
        discountPercent: 0,
        minimumPriceCents: quoteSettings.defaults.minimumPriceCents ?? 0
      },
      line
    )
    return formatQuoteNumber(issuedOn, dayNumber)
  })

// The line of a product of the catalog: its G-code, its name as designation,
// its minutes and its real margin, as they are now; the quote keeps them when
// the product changes later. Only a product of the catalog is offered: an
// archived or unknown one is a bug.
const productLine = <A extends { productId: number }>({
  productId,
  ...input
}: A) =>
  Effect.gen(function* () {
    const product = yield* found(
      (yield* readProducts).find((each) => each.id === productId),
      "product"
    )
    const fields = {
      ...input,
      slicedFileId: product.slicedFileId,
      name: product.name,
      realMarginPercent: product.realMarginPercent
    }
    const lineProduct: LineProduct = {
      id: product.id,
      minutes: {
        designMinutes: product.designMinutes,
        slicerMinutes: product.slicerMinutes,
        launchMinutes: product.launchMinutes,
        removalMinutes: product.removalMinutes,
        finishingMinutes: product.finishingMinutes,
        qualityMinutes: product.qualityMinutes
      }
    }
    return { fields, product: lineProduct }
  })

// Creates a draft quote for a product of the catalog.
export const createProductQuote = (input: NewProductQuoteFields) =>
  Effect.gen(function* () {
    const { fields, product } = yield* productLine(input)
    return yield* createQuote(fields, product)
  })

// "2026-12-09" + 30 days → "2027-01-08".
function addDays(day: string, days: number) {
  return DateTime.formatIsoDateUtc(
    DateTime.add(DateTime.makeUnsafe(`${day}T00:00:00Z`), { days })
  )
}

// The quote of this number, ready to show; undefined when there is none.
export const getQuote = (number: string) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    if (!parsed) return undefined
    yield* cancelExpired
    const quote = yield* readQuote(parsed.issuedOn, parsed.dayNumber)
    if (!quote) return undefined
    const client = yield* found(yield* getClient(quote.clientId), "client")
    const lines = quote.lines.map((line) => lineView(line, quote.status))
    const view: QuoteView = {
      quoteNumber: number,
      status: quote.status,
      clientId: quote.clientId,
      clientName: client.name,
      clientEmail: client.email,
      clientAddress: client.address,
      subject: quote.subject,
      issuedOn: quote.issuedOn,
      validUntil: addDays(quote.issuedOn, quote.validityDays),
      validityDays: quote.validityDays,
      depositPercent: quote.depositPercent,
      leadTimeBusinessDays: quote.leadTimeBusinessDays,
      rushSurchargePercent: quote.rushSurchargePercent,
      discountPercent: quote.discountPercent,
      minimumPriceCents: quote.minimumPriceCents,
      lines,
      stockShortages: yield* quoteStockShortages(quote),
      replacement: yield* quoteReplacement(quote),
      settingsChanged: yield* settingsChanged(quote),
      sentPdfHeader: quote.sentPdfHeader ?? null,
      quoteId: quote.id,
      ...quoteFigures(lines, quote)
    }
    return view
  })

// A quote that is no longer a draft keeps its adjustments (INTENT.md, Cycle de
// vie): a page left open after it was sent.
export class QuoteNotDraft extends Data.TaggedError("QuoteNotDraft")<{}> {}

// The draft of this number, with its lines; a quote that is no longer a
// draft fails with QuoteNotDraft.
const draftQuote = (number: string) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const quote = yield* found(
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber)),
      "quote"
    )
    if (quote.status !== "draft") return yield* new QuoteNotDraft()
    return quote
  })

// Saves the adjustments of a draft: rush surcharge, discount, deposit, lead
// time and validity. Its total and its end of validity follow when it is read
// again.
export const adjustQuote = (number: string, adjustments: QuoteAdjustments) =>
  Effect.gen(function* () {
    const quote = yield* draftQuote(number)
    // The status is checked again by the update: a quote sent in between is kept.
    const updated = yield* updateQuoteAdjustments(quote.id, adjustments)
    if (!updated) return yield* new QuoteNotDraft()
  })

// Changes the client and the subject of a draft.
export const editQuote = (number: string, details: QuoteDetailsFields) =>
  Effect.gen(function* () {
    const quote = yield* draftQuote(number)
    yield* found(yield* getClient(details.clientId), "client")
    // The status is checked again by the update: a quote sent in between is kept.
    const updated = yield* updateQuoteDetails(quote.id, details)
    if (!updated) return yield* new QuoteNotDraft()
  })

// The line of a draft the screen sent the id of.
const draftLine = (number: string, lineId: number) =>
  Effect.gen(function* () {
    const quote = yield* draftQuote(number)
    return yield* found(
      quote.lines.find((line) => line.id === lineId),
      "line"
    )
  })

// Changes the spool, the printer, the other costs, the quantity and the real
// margin of a line of a draft. Another spool, printer or quantity prices the
// whole line again, with the settings of the moment, as when it was created;
// otherwise the line keeps what it was calculated with (nothing changes
// without « Recalculer », story 30): the real margin and the other costs are
// saved alone. A product's line keeps the product's real margin: the screen
// does not offer it. Says whether the line was priced again.
export const editQuoteLine = (
  number: string,
  lineId: number,
  changes: QuoteLineChangesFields
) =>
  Effect.gen(function* () {
    const line = yield* draftLine(number, lineId)
    yield* found(
      line.productId === null ||
        changes.realMarginPercent === line.realMarginPercent
        ? line
        : null,
      "one-off part"
    )
    const repriced =
      changes.spoolId !== line.spoolId ||
      changes.printerId !== line.printerId ||
      changes.quantity !== line.quantity
    const priced = repriced ? yield* priceLine({ ...line, ...changes }) : {}
    // A product's line stays the product's: its id and minutes are kept.
    const updated = yield* updateQuoteLine(line.id, { ...changes, ...priced })
    if (!updated) return yield* new QuoteNotDraft()
    return { repriced }
  })

// Changes the labor minutes of a one-off part of a draft; its labor is counted
// again with the rates it keeps. A product's minutes are changed on the
// product, never on the line: the screen does not offer them.
export const setLineMinutes = (
  number: string,
  lineId: number,
  minutes: LaborMinutesFields
) =>
  Effect.gen(function* () {
    const line = yield* draftLine(number, lineId)
    yield* found(line.productId === null ? line : null, "one-off part")
    const updated = yield* updateQuoteLine(line.id, minutes)
    if (!updated) return yield* new QuoteNotDraft()
  })

// Adds a one-off part, or a product of the catalog with its minutes, to a
// draft (story 19), priced as on a new quote with the settings of the moment;
// the lines already there keep what they were calculated with. Gives back the
// line's id.
export const addQuoteLine = (
  number: string,
  input: NewQuoteLineFields,
  product?: LineProduct
) =>
  Effect.gen(function* () {
    const quote = yield* draftQuote(number)
    const line = yield* newLine(input, product)
    // The status is checked again by the addition: a quote sent in between is kept.
    const lineId = yield* insertQuoteLine(quote.id, line)
    if (lineId === undefined) return yield* new QuoteNotDraft()
    return lineId
  })

// Adds a product of the catalog to a draft; gives back the line's id.
export const addProductQuoteLine = (
  number: string,
  input: NewProductQuoteLineFields
) =>
  Effect.gen(function* () {
    const { fields, product } = yield* productLine(input)
    return yield* addQuoteLine(number, fields, product)
  })

// What a draft offers to choose from: the clients, spools and printers in
// service, never an archived one.
export type QuoteChoices = {
  clients: { id: number; name: string }[]
  spools: { id: number; name: string }[]
  printers: { id: number; model: string }[]
}

export const listQuoteChoices = Effect.gen(function* () {
  const [clients, spools, printers] = yield* Effect.all(
    [listClients, listSpools, listQuotablePrinters],
    { concurrency: "unbounded" }
  )
  const choices: QuoteChoices = {
    clients: clients.map(({ id, name }) => ({ id, name })),
    spools: spools.map(({ id, name }) => ({ id, name })),
    printers
  }
  return choices
})

// A quote of the list, ready to show; amounts in cents.
export type QuoteRow = {
  quoteNumber: string
  issuedOn: string
  clientName: string
  subject: string
  totalCents: number
  netProfitCents: number
  status: QuoteStatus
}

// A tab of the list: every quote, or the quotes of one status.
export type QuoteTab = "all" | QuoteStatus

export type QuotesList = { quotesByTab: Record<QuoteTab, QuoteRow[]> }

// A quote on its client's record; total in cents.
export type ClientQuoteRow = {
  quoteNumber: string
  subject: string
  totalCents: number
  status: QuoteStatus
}

const statuses: readonly QuoteStatus[] = [
  "draft",
  "sent",
  "accepted",
  "declined",
  "cancelled"
]

// The quotes of each tab: every quote in "all", each in the tab of its status,
// in the order given.
export function quotesByTab(
  rows: readonly QuoteRow[]
): Record<QuoteTab, QuoteRow[]> {
  const tabs: Record<QuoteTab, QuoteRow[]> = {
    all: [...rows],
    draft: [],
    sent: [],
    accepted: [],
    declined: [],
    cancelled: []
  }
  for (const status of statuses)
    tabs[status] = rows.filter((row) => row.status === status)
  return tabs
}

// The total and net profit of a quote, as it shows when opened: with its
// rush surcharge, discount and minimum price.
const totals = (quote: QuoteWithLines) =>
  quoteFigures(
    quote.lines.map((line) => lineView(line, quote.status)),
    quote
  )

// What each client brought in, by client id: the sum of the totals HT of its
// accepted quotes, rush surcharge, discount and minimum price included. A
// declined or cancelled quote never counts (INTENT.md, Cycle de vie).
export function revenueByClient(quotes: readonly QuoteWithLines[]) {
  const revenue = new Map<number, number>()
  for (const quote of quotes) {
    if (quote.status !== "accepted") continue
    revenue.set(
      quote.clientId,
      (revenue.get(quote.clientId) ?? 0) + totals(quote).totalCents
    )
  }
  return revenue
}

// The client list, ready to show: each active client with its revenue.
export const listClientsWithRevenue = Effect.gen(function* () {
  const [clients, quotes] = yield* Effect.all([listClients, readQuotes], {
    concurrency: "unbounded"
  })
  const revenue = revenueByClient(quotes)
  return clients.map((client): ClientRow => ({
    ...client,
    revenueCents: revenue.get(client.id) ?? 0
  }))
})

// Every quote, the latest first, in the tab of its status. The client's name
// comes from the active and the archived clients: an archived client keeps
// its quotes.
export const listQuotes = Effect.gen(function* () {
  yield* cancelExpired
  const [quotes, active, archived] = yield* Effect.all(
    [readQuotes, listClients, listArchivedClients],
    { concurrency: "unbounded" }
  )
  const names = new Map(
    [...active, ...archived].map((client) => [client.id, client.name])
  )
  const rows: QuoteRow[] = []
  for (const quote of quotes) {
    const figures = totals(quote)
    rows.push({
      quoteNumber: formatQuoteNumber(quote.issuedOn, quote.dayNumber),
      issuedOn: quote.issuedOn,
      clientName: yield* found(names.get(quote.clientId), "client"),
      subject: quote.subject,
      totalCents: figures.totalCents,
      netProfitCents: figures.netProfitCents,
      status: quote.status
    })
  }
  const list: QuotesList = { quotesByTab: quotesByTab(rows) }
  return list
})

// A client's quotes, the latest first.
export const listClientQuotes = (clientId: number) =>
  Effect.map(
    Effect.andThen(cancelExpired, readClientQuotes(clientId)),
    (quotes) =>
      quotes.map((quote): ClientQuoteRow => ({
        quoteNumber: formatQuoteNumber(quote.issuedOn, quote.dayNumber),
        subject: quote.subject,
        totalCents: totals(quote).totalCents,
        status: quote.status
      }))
  )

// A quote that is not sent has no answer to mark and is not modified into a
// new version (INTENT.md, Cycle de vie): a page left open after it was
// accepted, declined or cancelled.
export class QuoteNotSent extends Data.TaggedError("QuoteNotSent")<{}> {}

// What the client answered: accepted or declined.
export type { QuoteDecision }

// Marks a sent quote accepted, at the client's signature, or declined
// (INTENT.md, Cycle de vie), at this moment; its prices stay as they are.
// Gives back the month of the decision in the time zone of the settings
// ("2026-12"): an accepted quote counts in the revenue of that month. The
// status is checked by the update itself: a quote that is not sent, or no
// longer, fails with QuoteNotSent.
export const decideQuote = (number: string, decision: QuoteDecision) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const quote = yield* found(
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber)),
      "quote"
    )
    yield* cancelExpired
    const now = yield* DateTime.now
    const updated = yield* markQuoteDecided(
      quote.id,
      decision,
      DateTime.toDateUtc(now)
    )
    if (!updated) return yield* new QuoteNotSent()
    const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
    const day = DateTime.formatIsoDate(
      DateTime.setZoneNamedUnsafe(now, timeZone)
    )
    return { month: day.slice(0, 7) }
  })

// The day it is now in the time zone of the settings, and that moment.
const today = Effect.gen(function* () {
  const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
  const now = yield* DateTime.now
  return {
    day: DateTime.formatIsoDate(DateTime.setZoneNamedUnsafe(now, timeZone)),
    now: DateTime.toDateUtc(now)
  }
})

// Modifies a sent quote (INTENT.md, Cycle de vie): it is cancelled, and a
// draft copy of it is created, its lines as they were calculated (« Recalculer
// », story 30, takes the new settings), numbered on the day of the settings'
// time zone; gives back the copy's number, to modify and send again.
export const reviseQuote = (number: string) =>
  Effect.gen(function* () {
    // An expired quote is cancelled first: it is no longer modified.
    yield* cancelExpired
    const parsed = parseQuoteNumber(number)
    const quote = yield* found(
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber)),
      "quote"
    )
    if (quote.status !== "sent") return yield* new QuoteNotSent()
    const { day, now } = yield* today
    // The status is checked again by the copy: a quote changed in between is kept.
    const dayNumber = yield* replaceSentQuote(quote.id, day, now)
    if (dayNumber === undefined) return yield* new QuoteNotSent()
    return formatQuoteNumber(day, dayNumber)
  })

// The day a replaced quote was cancelled, in the time zone of the settings,
// and the number of the draft that replaces it.
export type QuoteReplacement = { cancelledOn: string; quoteNumber: string }

function quoteReplacement(quote: Quote) {
  return Effect.gen(function* () {
    if (quote.replacedById === null) return null
    const copy = yield* found(
      yield* getQuoteDay(quote.replacedById),
      "replacement"
    )
    const cancelledAt = yield* found(quote.cancelledAt, "cancellation")
    const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
    const replacement: QuoteReplacement = {
      cancelledOn: DateTime.formatIsoDate(
        DateTime.setZoneNamedUnsafe(
          DateTime.fromDateUnsafe(cancelledAt),
          timeZone
        )
      ),
      quoteNumber: formatQuoteNumber(copy.issuedOn, copy.dayNumber)
    }
    return replacement
  })
}

// A sent quote whose end of validity has passed without acceptance is
// cancelled (INTENT.md, Cycle de vie): it expires the day after its end of
// validity, in the time zone of the settings. Checked before the quotes are
// read or answered, so that none is ever seen sent once expired: no scheduled
// task. It is cancelled at this moment.
const cancelExpired = Effect.gen(function* () {
  const { day, now } = yield* today
  yield* cancelExpiredQuotes(day, now)
})

// Deletes a draft, with its lines (INTENT.md, Cycle de vie: only a draft is
// deleted); its number is never given again. The status is checked by the
// delete itself: a quote that is not a draft, or no longer, fails with
// QuoteNotDraft.
export const deleteQuote = (number: string) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const quote = yield* found(
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber)),
      "quote"
    )
    const deleted = yield* deleteDraftQuote(quote.id)
    if (!deleted) return yield* new QuoteNotDraft()
  })

// What a line priced again now would keep, without the names of its spool
// and printer: its rates and amounts.
const repricedLine = (line: QuoteLine) =>
  Effect.map(
    priceLine(line),
    ({ spoolName: _spoolName, printerModel: _printerModel, ...priced }) =>
      priced
  )

// Whether a draft, priced again now, would change (INTENT.md, Cycle de vie):
// each line is priced with the settings, spools and printers of the moment and
// compared to what it kept, nothing is written. A line that can no longer be
// priced (spool or printer archived, rate missing) counts as unchanged; a quote
// that is no longer a draft never changes.
function settingsChanged(quote: QuoteWithLines) {
  return Effect.gen(function* () {
    if (quote.status !== "draft") return false
    for (const line of quote.lines) {
      const priced = yield* repricedLine(line).pipe(
        Effect.catch(() => Effect.succeed(null))
      )
      if (
        priced &&
        (Object.keys(priced) as (keyof typeof priced)[]).some(
          (column) => priced[column] !== line[column]
        )
      )
        return true
    }
    return false
  })
}

// Recalculates every line of a draft with the settings of the moment
// (INTENT.md, Cycle de vie, « Recalculer »): each line keeps its quantity,
// minutes, real margin, other costs and product. A line that can no longer be
// priced fails the whole quote with its typed error, and nothing changes.
export const recalculateQuote = (number: string) =>
  Effect.gen(function* () {
    const quote = yield* draftQuote(number)
    const lines = yield* Effect.forEach(quote.lines, (line) =>
      Effect.map(priceLine(line), (priced) => ({ id: line.id, ...priced }))
    )
    // The status is checked again by the update: a quote sent in between is kept.
    const updated = yield* repriceQuoteLines(quote.id, lines)
    if (!updated) return yield* new QuoteNotDraft()
  })

// The clients page: the active clients with their revenue and the archived
// ones, read concurrently, so that the page loads in one request.
export const getClientsPage = Effect.all(
  { clients: listClientsWithRevenue, archived: listArchivedClients },
  { concurrency: "unbounded" }
)

// A client's page: its record, null when there is none with this id, and its
// quotes, read concurrently, so that the page loads in one request.
export const getClientPage = (id: number) =>
  Effect.all(
    {
      client: Effect.map(getClient(id), (client) => client ?? null),
      quotes: listClientQuotes(id)
    },
    { concurrency: "unbounded" }
  )

// The new quote page: the clients and the products of the catalog to choose
// from, and the draft a piece is added to when there is a number, null when
// there is none with it; read concurrently, so that the page loads in one
// request.
export const getNewQuotePage = (number: string | undefined) =>
  Effect.all(
    {
      clients: listClients,
      products: listProducts,
      quote:
        number === undefined
          ? Effect.succeed(null)
          : Effect.map(getQuote(number), (quote) => quote ?? null)
    },
    { concurrency: "unbounded" }
  )

// The dashboard (story 35) cancels the expired quotes before following the
// sent ones, and reads their end of validity as the quote's screen does.
export { addDays, cancelExpired, today }
