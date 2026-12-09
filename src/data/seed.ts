// The development data, seeded by `vp run db:reset` into an empty database:
// every screen has something to show. The base rows (settings, clients,
// printers, spools) are written as they are; everything with an amount goes
// through the services, as the screens would, at a moment of the past relative
// to the day of the seed: the G-codes are read by the real parser, the quotes
// priced by the real calculation, the prints deducted from the spools.
import { DateTime, Effect, Layer } from "effect"
import { TestClock } from "effect/testing"

import { clientsSeed } from "@/data/clients.seed"
import { Database, type Db } from "@/data/database"
import { printersSeed, wearPartsSeed } from "@/data/printers.seed"
import { getQuote as readQuote, markQuoteSent } from "@/data/quotes.repository"
import { clients, printers, settings, spools, wearParts } from "@/data/schema"
import {
  fixedCostsSeed,
  productionCostsSeed,
  quoteHeaderSeed,
  quoteSettingsSeed
} from "@/data/settings.seed"
import { gcodesSeed } from "@/data/sliced-files.seed"
import { spoolsSeed } from "@/data/spool.seed"
import { getQuotePrints, recordPrint } from "@/services/prints.service"
import { addProduct, archiveProduct } from "@/services/products.service"
import { pdfHeader } from "@/services/quote-pdf.service"
import {
  addProductQuoteLine,
  adjustQuote,
  createProductQuote,
  createQuote,
  decideQuote,
  listQuotes,
  parseQuoteNumber,
  reviseQuote
} from "@/services/quotes.service"
import { getQuoteSettings } from "@/services/settings.service"
import { importSlicedFile } from "@/services/sliced-file.service"
import { weighSpool } from "@/services/spool.service"

const { timeZone } = quoteSettingsSeed

// The row a scenario names: a misspelled name fails the seed with that name,
// not with an obscure foreign key error later.
export function lookup<T>(
  rows: Record<string, T>,
  name: string,
  kind: string
): T {
  const row = rows[name]
  if (row === undefined) throw new Error(`Seed: no ${kind} "${name}"`)
  return row
}

// The ids of the base rows, by the names the scenarios use.
type BaseRows = {
  clientIds: number[]
  printerIds: Record<string, number>
  spoolIds: Record<string, number>
}

const insertBaseRows = async (db: Db): Promise<BaseRows> => {
  await db.insert(settings).values({
    id: 1,
    ...fixedCostsSeed,
    ...productionCostsSeed,
    ...quoteHeaderSeed,
    ...quoteSettingsSeed
  })
  const addedClients = await db
    .insert(clients)
    .values(clientsSeed)
    .returning({ id: clients.id })
  const addedPrinters = await db
    .insert(printers)
    .values(printersSeed)
    .returning({ id: printers.id, model: printers.model })
  await db
    .insert(wearParts)
    .values(
      addedPrinters.flatMap(({ id, model }) =>
        (wearPartsSeed[model] ?? []).map((part) => ({ ...part, printerId: id }))
      )
    )
  const addedSpools = await db
    .insert(spools)
    .values(spoolsSeed)
    .returning({ id: spools.id, colorName: spools.colorName })
  return {
    clientIds: addedClients.map(({ id }) => id),
    printerIds: Object.fromEntries(
      addedPrinters.map(({ id, model }) => [model, id])
    ),
    spoolIds: Object.fromEntries(
      addedSpools.map(({ id, colorName }) => [colorName, id])
    )
  }
}

// What a quote of the seed goes through, each step at its moment.
type QuoteScenario = {
  client: number
  subject: string
  line:
    | { product: string; spool: string; quantity: number }
    | {
        gcode: string
        name: string
        spool: string
        quantity: number
        realMarginPercent: number
      }
  extraProduct?: { product: string; spool: string; quantity: number }
  adjustments?: { rushSurchargePercent: number; discountPercent: number }
  createdAt: Date
  sentAt?: Date
  decided?: { at: Date; decision: "accepted" | "declined" }
  revised?: { at: Date; copySentAt: Date }
  prints?: { at: Date; failed: boolean }[]
}

// The oldest of the quotes of the seed made "minutes ago".
const recentMinutes = 90

// The moments of the seed, relative to its day, in the time zone of the
// settings: the current month is the dashboard's.
function calendar(now: Date) {
  const zonedNow = DateTime.makeZonedUnsafe(now, { timeZone })
  const monthStart = DateTime.startOf(zonedNow, "month")
  const sinceMonthStart =
    (now.getTime() - DateTime.toEpochMillis(monthStart)) / 60_000
  return {
    daysAgo: (days: number, hours = 0) =>
      DateTime.toDateUtc(DateTime.subtract(zonedNow, { days, hours })),
    // Never before the start of the month: right after midnight on the 1st the
    // minutes are squeezed, in the same order, so the quotes accepted "this
    // month" stay in it.
    minutesAgo: (minutes: number) =>
      DateTime.toDateUtc(
        DateTime.subtract(zonedNow, {
          minutes: minutes * Math.min(1, sinceMonthStart / recentMinutes)
        })
      ),
    // The 10th of a past month at 10:00, plus some days.
    monthsAgo: (months: number, days = 0) =>
      DateTime.toDateUtc(
        DateTime.add(DateTime.subtract(monthStart, { months }), {
          days: 9 + days,
          hours: 10
        })
      )
  }
}

// The quotes of the seed: accepted over the last 12 months for the chart,
// and one of each status for the list and the quotes to follow.
function quoteScenarios(now: Date): QuoteScenario[] {
  const { daysAgo, minutesAgo, monthsAgo } = calendar(now)
  const productLine = (product: string, spool: string, quantity: number) => ({
    product,
    spool,
    quantity
  })
  const acceptedIn = (months: number) => ({
    createdAt: monthsAgo(months),
    sentAt: monthsAgo(months, 1),
    decided: { at: monthsAgo(months, 3), decision: "accepted" as const }
  })
  return [
    {
      client: 0,
      subject: "Garde-mains M4 pour la boutique",
      line: productLine("Garde-main M4", "noir", 10),
      ...acceptedIn(11)
    },
    {
      client: 1,
      subject: "Chargeurs du club",
      line: productLine("Chargeur M4", "noir galaxie", 20),
      ...acceptedIn(10)
    },
    {
      client: 2,
      subject: "Supports de téléphone",
      line: {
        gcode: "phone-stand",
        name: "Support de téléphone",
        spool: "noir galaxie",
        quantity: 4,
        realMarginPercent: 50
      },
      ...acceptedIn(8)
    },
    {
      client: 0,
      subject: "Boîtiers de batterie",
      line: productLine("Boîtier de batterie", "turquoise", 6),
      ...acceptedIn(7)
    },
    {
      client: 3,
      subject: "Supports de lunette pour l’association",
      line: productLine("Support de lunette", "blanc", 12),
      adjustments: { rushSurchargePercent: 10, discountPercent: 0 },
      ...acceptedIn(5)
    },
    {
      client: 1,
      subject: "Garde-mains de rechange",
      line: productLine("Garde-main M4", "noir", 8),
      ...acceptedIn(4)
    },
    {
      client: 4,
      subject: "Un support de téléphone",
      line: {
        gcode: "phone-stand",
        name: "Support de téléphone",
        spool: "gris",
        quantity: 2,
        realMarginPercent: 40
      },
      ...acceptedIn(3)
    },
    {
      client: 0,
      subject: "Chargeurs pour la saison",
      line: productLine("Chargeur M4", "noir galaxie", 30),
      adjustments: { rushSurchargePercent: 0, discountPercent: 5 },
      ...acceptedIn(2)
    },
    {
      client: 3,
      subject: "Garde-mains pour le tournoi",
      line: productLine("Garde-main M4", "noir", 4),
      ...acceptedIn(1),
      prints: [
        { at: monthsAgo(1, 4), failed: false },
        { at: monthsAgo(1, 5), failed: false }
      ]
    },
    {
      client: 0,
      subject: "Garde-mains et supports de lunette",
      line: productLine("Garde-main M4", "noir", 6),
      extraProduct: productLine("Support de lunette", "blanc", 2),
      createdAt: minutesAgo(90),
      sentAt: minutesAgo(80),
      decided: { at: minutesAgo(70), decision: "accepted" },
      prints: [
        { at: minutesAgo(60), failed: false },
        { at: minutesAgo(50), failed: true },
        { at: minutesAgo(40), failed: false }
      ]
    },
    {
      client: 2,
      subject: "Supports de téléphone noirs",
      line: {
        gcode: "phone-stand",
        name: "Support de téléphone",
        spool: "noir galaxie",
        quantity: 6,
        realMarginPercent: 50
      },
      createdAt: minutesAgo(35),
      sentAt: minutesAgo(30),
      decided: { at: minutesAgo(25), decision: "accepted" },
      prints: [{ at: minutesAgo(20), failed: false }]
    },
    // Expired: sent, never answered, cancelled when the list is opened at the end of the seed, long after its validity.
    {
      client: 1,
      subject: "Supports de lunette pour le stand",
      line: productLine("Support de lunette", "blanc", 5),
      createdAt: daysAgo(50),
      sentAt: daysAgo(49)
    },
    {
      client: 4,
      subject: "Garde-mains personnalisés",
      line: productLine("Garde-main M4", "noir", 2),
      createdAt: daysAgo(40),
      sentAt: daysAgo(39),
      decided: { at: daysAgo(36), decision: "declined" }
    },
    // Draft close to the end of its validity.
    {
      client: 1,
      subject: "Boîtiers de batterie du club",
      line: {
        gcode: "boitier-batterie",
        name: "Boîtier de batterie renforcé",
        spool: "turquoise",
        quantity: 3,
        realMarginPercent: 55
      },
      createdAt: daysAgo(27)
    },
    // Sent, close to the end of its validity.
    {
      client: 0,
      subject: "Chargeurs de réserve",
      line: productLine("Chargeur M4", "noir galaxie", 10),
      createdAt: daysAgo(26),
      sentAt: daysAgo(25)
    },
    // Modified once sent: cancelled, its draft copy sent again.
    {
      client: 3,
      subject: "Garde-mains pour les nouveaux membres",
      line: productLine("Garde-main M4", "noir", 5),
      createdAt: daysAgo(20),
      sentAt: daysAgo(19),
      revised: { at: daysAgo(15), copySentAt: daysAgo(14) }
    },
    {
      client: 3,
      subject: "Boîtiers de batterie",
      line: productLine("Boîtier de batterie", "turquoise", 4),
      createdAt: daysAgo(6),
      sentAt: daysAgo(5)
    },
    {
      client: 4,
      subject: "Supports de lunette",
      line: productLine("Support de lunette", "blanc", 3),
      createdAt: daysAgo(2)
    },
    // Short of stock: the orange spool is nearly empty.
    {
      client: 2,
      subject: "Supports de téléphone orange",
      line: {
        gcode: "phone-stand",
        name: "Support de téléphone",
        spool: "orange",
        quantity: 40,
        realMarginPercent: 45
      },
      createdAt: daysAgo(1)
    }
  ]
}

// The products of the catalog, by name: their G-code, minutes and real margin.
const productsSeed = [
  {
    name: "Garde-main M4",
    gcode: "garde-main-m4",
    minutes: [0, 10, 5, 3, 5, 2],
    realMarginPercent: 60
  },
  {
    name: "Chargeur M4",
    gcode: "chargeur-m4",
    minutes: [0, 5, 5, 2, 3, 1],
    realMarginPercent: 65
  },
  {
    name: "Boîtier de batterie",
    gcode: "boitier-batterie",
    minutes: [15, 10, 5, 3, 5, 2],
    realMarginPercent: 50
  },
  {
    name: "Support de lunette",
    gcode: "support-lunette",
    minutes: [0, 5, 5, 2, 3, 1],
    realMarginPercent: 55
  },
  // Taken out of the catalog.
  {
    name: "Support de téléphone (ancien)",
    gcode: "phone-stand",
    minutes: [0, 10, 5, 3, 5, 2],
    realMarginPercent: 40,
    archived: true
  }
]

// Runs an effect with the clock at this moment.
const at = <A, E, R>(moment: Date, effect: Effect.Effect<A, E, R>) =>
  Effect.andThen(TestClock.setTime(moment.getTime()), effect).pipe(
    Effect.provide(TestClock.layer())
  )

const dayOf = (moment: Date) =>
  DateTime.formatIsoDate(
    DateTime.setZoneNamedUnsafe(DateTime.fromDateUnsafe(moment), timeZone)
  )

// Marks a draft sent at this moment, as the email would, with the header of
// its PDF kept (INTENT.md, Cycle de vie): no email leaves.
const markSent = (number: string, moment: Date) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const quote =
      parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber))
    if (!quote) return yield* Effect.die(`No quote ${number}`)
    yield* markQuoteSent(quote.id, moment, pdfHeader(yield* getQuoteSettings))
  })

const seed = (base: BaseRows, now: Date) =>
  Effect.gen(function* () {
    const { clientIds, printerIds, spoolIds } = base
    const firstImport = calendar(now).monthsAgo(12)
    const fileIds: Record<string, number> = {}
    for (const [partName, text] of Object.entries(gcodesSeed)) {
      const file = new File([text], `${partName}.gcode`)
      const view = yield* at(firstImport, importSlicedFile(file))
      fileIds[partName] = view.id
    }
    const printerOf = (gcode: string) => {
      const model = gcode.match(/^; printer_model = (.+)$/m)?.[1]
      if (!model) throw new Error("Seed: no printer_model in a G-code")
      return lookup(printerIds, model, "printer")
    }

    const productIds: Record<string, number> = {}
    for (const product of productsSeed) {
      const [design, slicer, launch, removal, finishing, quality] =
        product.minutes
      const id = yield* at(
        firstImport,
        addProduct({
          name: product.name,
          slicedFileId: lookup(fileIds, product.gcode, "sliced file"),
          designMinutes: design ?? 0,
          slicerMinutes: slicer ?? 0,
          launchMinutes: launch ?? 0,
          removalMinutes: removal ?? 0,
          finishingMinutes: finishing ?? 0,
          qualityMinutes: quality ?? 0,
          realMarginPercent: product.realMarginPercent
        })
      )
      productIds[product.name] = id
      if (product.archived) yield* at(firstImport, archiveProduct({ id }))
    }
    const productGcode = (name: string) => {
      const product = productsSeed.find((each) => each.name === name)
      if (!product) throw new Error(`Seed: no product "${name}"`)
      return lookup(gcodesSeed, product.gcode, "G-code")
    }
    const spoolId = (colorName: string) => lookup(spoolIds, colorName, "spool")

    // Each step at its moment, in the order of time: a quote read later than
    // its end of validity is cancelled, as in the app.
    const numbers = new Map<QuoteScenario, string>()
    const number = (scenario: QuoteScenario) =>
      Effect.suspend(() => Effect.fromNullishOr(numbers.get(scenario))).pipe(
        Effect.orDie
      )
    const steps: {
      moment: Date
      run: Effect.Effect<unknown, unknown, Database>
    }[] = []
    for (const scenario of quoteScenarios(now)) {
      const { line } = scenario
      const clientId = clientIds[scenario.client]
      if (clientId === undefined)
        throw new Error(`Seed: no client ${scenario.client}`)
      const create =
        "product" in line
          ? createProductQuote({
              clientId,
              subject: scenario.subject,
              productId: lookup(productIds, line.product, "product"),
              spoolId: spoolId(line.spool),
              printerId: printerOf(productGcode(line.product)),
              quantity: line.quantity
            })
          : createQuote({
              clientId,
              subject: scenario.subject,
              slicedFileId: lookup(fileIds, line.gcode, "sliced file"),
              spoolId: spoolId(line.spool),
              printerId: printerOf(lookup(gcodesSeed, line.gcode, "G-code")),
              name: line.name,
              quantity: line.quantity,
              realMarginPercent: line.realMarginPercent
            })
      steps.push({
        moment: scenario.createdAt,
        run: Effect.gen(function* () {
          const created = yield* create
          numbers.set(scenario, created)
          const { extraProduct, adjustments } = scenario
          if (extraProduct)
            yield* addProductQuoteLine(created, {
              productId: lookup(productIds, extraProduct.product, "product"),
              spoolId: spoolId(extraProduct.spool),
              printerId: printerOf(productGcode(extraProduct.product)),
              quantity: extraProduct.quantity
            })
          if (adjustments)
            yield* adjustQuote(created, {
              ...adjustments,
              depositPercent: quoteSettingsSeed.depositPercent,
              leadTimeBusinessDays: quoteSettingsSeed.leadTimeBusinessDays,
              validityDays: quoteSettingsSeed.validityDays
            })
        })
      })
      const { sentAt, decided, revised, prints = [] } = scenario
      if (sentAt)
        steps.push({
          moment: sentAt,
          run: Effect.flatMap(number(scenario), (each) =>
            markSent(each, sentAt)
          )
        })
      if (decided)
        steps.push({
          moment: decided.at,
          run: Effect.flatMap(number(scenario), (each) =>
            decideQuote(each, decided.decision)
          )
        })
      if (revised) {
        let copy = ""
        steps.push({
          moment: revised.at,
          run: Effect.gen(function* () {
            copy = yield* reviseQuote(yield* number(scenario))
          })
        })
        steps.push({
          moment: revised.copySentAt,
          run: Effect.suspend(() => markSent(copy, revised.copySentAt))
        })
      }
      for (const print of prints)
        steps.push({
          moment: print.at,
          run: Effect.gen(function* () {
            const quoteNumber = yield* number(scenario)
            const quote = yield* Effect.fromNullishOr(
              yield* getQuotePrints(quoteNumber)
            )
            const printed = yield* Effect.fromNullishOr(quote.lines[0])
            yield* recordPrint(quoteNumber, {
              quoteLineId: printed.id,
              spoolId: printed.spoolId,
              printedOn: dayOf(print.at),
              // A failed print stopped halfway.
              grams: print.failed
                ? Math.ceil(printed.plateGrams / 2)
                : printed.plateGrams,
              failed: print.failed
            })
          })
        })
    }
    steps.sort((a, b) => a.moment.getTime() - b.moment.getTime())
    for (const step of steps) yield* at(step.moment, Effect.orDie(step.run))

    // Weighed today: the orange spool nearly empty, under its alert threshold.
    yield* weighSpool({
      spoolId: spoolId("orange"),
      weighedGrams: 320,
      emptySpoolGrams: 200
    })
    yield* weighSpool({
      spoolId: spoolId("gris"),
      weighedGrams: 850,
      emptySpoolGrams: 200
    })
    // The expired quotes are cancelled now, as the list would on opening.
    yield* at(now, listQuotes)
  })

// Fills an empty database with the development data, relative to this moment.
export async function seedDatabase(db: Db, now = new Date()) {
  const base = await insertBaseRows(db)
  await Effect.runPromise(
    Effect.orDie(seed(base, now)).pipe(
      Effect.provide(Layer.succeed(Database, db))
    )
  )
}
