import { Data, DateTime, Effect, Option } from "effect"

import {
  addQuote,
  getQuote as readQuote,
  updateQuoteAdjustments,
  type QuoteAdjustments,
  type QuoteLine
} from "@/data/quotes.repository"
import type { QuoteStatus } from "@/data/schema"
import { getSlicedFile, type SlicedFile } from "@/data/sliced-file.repository"
import { getClient } from "@/services/clients.service"
import { listPrinters } from "@/services/printers.service"
import { defaultMinutes } from "@/services/products.validator"
import type { NewQuoteFields } from "@/services/quotes.validator"
import {
  getFixedCosts,
  getProductionCosts,
  getQuoteSettings
} from "@/services/settings.service"
import { filamentHundredthsGrams } from "@/services/sliced-file.service"
import { listSpools } from "@/services/spool.service"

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
  spoolName: string
  printerModel: string
  // The filament counted, in whole grams.
  filamentGrams: number
  plates: number
  // Time of one plate, to the minute.
  plateMinutes: number
  // Print time of the line: plates × time of one plate.
  printSeconds: number
  // The minutes of a one-off part are typed on a draft.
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
  quoteNumber: string
  status: QuoteStatus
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
}

// What a line is calculated from: its G-code, the rates of its spool and
// printer (as the tool shows them, to the cent), the rates of the settings and
// the quantity.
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
    hourlyDepreciationCents: number
    hourlyWearCents: number
  }
  costs: {
    kwhPriceTenThousandths: number
    consumablesCentsPerHour: number
    fixedCostPerHourCents: number
  }
  quantity: number
}

// What a line keeps of its calculation: the filament counted (hundredths of
// g), the plates, the time of one plate (seconds) and each cost, in cents.
export type LineCalculation = {
  filamentHundredthsGrams: number
  plates: number
  plateSeconds: number
  filamentCents: number
  electricityCents: number
  machineWearCents: number
  consumablesCents: number
  fixedCostsCents: number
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

// The line's cost items that depend on its G-code, spool, printer and the
// settings (INTENT.md, Ligne de devis), each rounded to the cent. Failures,
// preheat, the nozzle's wear factor and the rounding of the print time come
// with story 16.
export function calculateLine({
  file,
  spool,
  printer,
  costs,
  quantity
}: LineInputs): LineCalculation {
  const plates = Math.ceil(quantity / file.copies)
  const printSeconds = plates * file.printSeconds
  // The plate's filament, from the volume for a spool of another density.
  const plateGrams = filamentHundredthsGrams(file, spool.densityThousandths)
  // Weight of one piece × quantity, in hundredths of g.
  const lineGrams = (plateGrams * quantity) / file.copies
  const perHour = (centsPerHour: number) =>
    Math.round((printSeconds * centsPerHour) / secondsPerHour)
  return {
    filamentHundredthsGrams: Math.round(lineGrams),
    plates,
    plateSeconds: file.printSeconds,
    // grams / 1000 × price per kg.
    filamentCents: Math.round((lineGrams * spool.pricePerKgCents) / 100_000),
    // plates × power (kW) × time of a plate (h) × kWh price (cents).
    electricityCents: Math.round(
      (plates *
        printer.powerWatts *
        file.printSeconds *
        costs.kwhPriceTenThousandths) /
        (1000 * secondsPerHour * 100)
    ),
    machineWearCents: perHour(
      printer.hourlyDepreciationCents + printer.hourlyWearCents
    ),
    consumablesCents: perHour(costs.consumablesCentsPerHour),
    fixedCostsCents: perHour(costs.fixedCostPerHourCents)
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
    spoolName: line.spoolName,
    printerModel: line.printerModel,
    filamentGrams: Math.round(line.filamentHundredthsGrams / 100),
    plates: line.plates,
    plateMinutes: Math.round(line.plateSeconds / 60),
    printSeconds: line.plates * line.plateSeconds,
    laborEditable: status === "draft",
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

// Creates a draft quote for a one-off part, calculated with the settings of
// the moment (INTENT.md, Cycle de vie), numbered on the day of the settings'
// time zone; gives back its number. A setting never saved counts 0.
export const createQuote = (input: NewQuoteFields) =>
  Effect.gen(function* () {
    const file = yield* found(
      yield* getSlicedFile(input.slicedFileId),
      "sliced file"
    )
    yield* found(yield* getClient(input.clientId), "client")
    const spool = yield* found(
      (yield* listSpools).find((each) => each.id === input.spoolId),
      "spool"
    )
    const pricePerKgCents = yield* found(spool.pricePerKgCents, "price per kg")
    const printer = yield* found(
      (yield* listPrinters).find((each) => each.id === input.printerId),
      "printer"
    )
    const hourlyDepreciationCents = yield* found(
      printer.hourlyDepreciationCents,
      "hourly depreciation"
    )
    const hourlyWearCents = yield* found(printer.hourlyWearCents, "hourly wear")
    const production = yield* getProductionCosts
    const fixedCosts = yield* getFixedCosts
    const quoteSettings = yield* getQuoteSettings
    const rates = production.laborRates
    const now = yield* DateTime.now
    const issuedOn = DateTime.formatIsoDate(
      DateTime.setZoneNamedUnsafe(
        now,
        quoteSettings.currencyAndTimeZone.timeZone
      )
    )
    const calculation = calculateLine({
      file,
      spool: { densityThousandths: spool.densityThousandths, pricePerKgCents },
      printer: {
        powerWatts: printer.powerWatts,
        hourlyDepreciationCents,
        hourlyWearCents
      },
      costs: {
        kwhPriceTenThousandths:
          production.electricity?.kwhPriceTenThousandths ?? 0,
        consumablesCentsPerHour:
          production.electricity?.consumablesCentsPerHour ?? 0,
        fixedCostPerHourCents: fixedCosts?.perHourCents ?? 0
      },
      quantity: input.quantity
    })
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
      {
        slicedFileId: input.slicedFileId,
        spoolId: input.spoolId,
        printerId: input.printerId,
        name: input.name,
        quantity: input.quantity,
        realMarginPercent: input.realMarginPercent,
        ...defaultMinutes,
        otherCostsCents: 0,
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
    )
    return formatQuoteNumber(issuedOn, dayNumber)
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
    const quote = yield* readQuote(parsed.issuedOn, parsed.dayNumber)
    if (!quote) return undefined
    const client = yield* found(yield* getClient(quote.clientId), "client")
    const lines = quote.lines.map((line) => lineView(line, quote.status))
    const view: QuoteView = {
      quoteNumber: number,
      status: quote.status,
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
      ...quoteFigures(lines, quote)
    }
    return view
  })

// A quote that is no longer a draft keeps its adjustments (INTENT.md, Cycle de
// vie): a page left open after it was sent.
export class QuoteNotDraft extends Data.TaggedError("QuoteNotDraft")<{}> {}

// Saves the adjustments of a draft: rush surcharge, discount, deposit and lead
// time. Its total follows when it is read again.
export const adjustQuote = (number: string, adjustments: QuoteAdjustments) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const quote = yield* found(
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber)),
      "quote"
    )
    if (quote.status !== "draft") return yield* new QuoteNotDraft()
    yield* updateQuoteAdjustments(quote.id, adjustments)
  })
