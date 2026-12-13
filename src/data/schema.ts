import {
  type AnyPgColumn,
  boolean,
  bytea,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique
} from "drizzle-orm/pg-core"

// The workshop settings: a single row (id 1). Amounts in cents, durations in
// minutes. Each group is saved on its own, so its columns stay null until then.
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  // Fixed costs of the workshop, per month.
  rentCents: integer(),
  propertyTaxCents: integer(),
  chargesCents: integer(),
  insuranceCents: integer(),
  softwareCents: integer(),
  internetPhoneCents: integer(),
  equipmentCents: integer(),
  printMinutesPerMonth: integer(),
  // Hourly rate of each labor step, in cents per hour.
  laborRateDesignCents: integer(),
  laborRateSlicerCents: integer(),
  laborRateLaunchCents: integer(),
  laborRateRemovalCents: integer(),
  laborRateFinishingCents: integer(),
  laborRateQualityCents: integer(),
  // Electricity and consumables: the kWh price in ten-thousandths of a euro
  // (4 decimals), the consumables in cents per print hour.
  kwhPriceTenThousandths: integer(),
  consumablesCentsPerHour: integer(),
  // Failure rate of each material, in whole percent.
  failurePercentPla: integer(),
  failurePercentPetg: integer(),
  failurePercentAbsAsa: integer(),
  failurePercentTpu: integer(),
  // Nozzle wear factor of each filament, in hundredths (× 1,2 → 120).
  wearFactorNormalHundredths: integer(),
  wearFactorTpuHundredths: integer(),
  wearFactorAbrasiveHundredths: integer(),
  wearFactorGlowHundredths: integer(),
  // Print time: exact, or rounded up to the hour for each plate.
  roundPrintTimeUp: boolean(),
  // Header of the quote PDF; each field optional, its length checked by the
  // form schema.
  companyName: text(),
  companyAddress: text(),
  companySiret: text(),
  senderEmail: text(),
  companyPhone: text(),
  // The logo of the header: a PNG or JPEG file of 1 Mo at most, its type read
  // from its bytes; both null without a logo.
  companyLogo: bytea(),
  companyLogoMimeType: text(),
  // Defaults of a new quote: minimum price in cents, deposit in whole percent,
  // validity in days, lead time in business days, legal notices of the PDF.
  minimumPriceCents: integer(),
  depositPercent: integer(),
  validityDays: integer(),
  leadTimeBusinessDays: integer(),
  legalNotice: text(),
  // Currency of the amounts (ISO 4217 code) and time zone of the dates (IANA).
  currency: text(),
  timeZone: text()
})

// The workshop's clients. An optional field left empty is null; the lengths
// from INTENT.md are checked by the shared schema (clients.validator.ts). An
// archived client keeps its row (its quotes stay), with the time it was
// archived; null while it is active.
export const clients = pgTable("clients", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  company: text(),
  contactLastName: text(),
  contactFirstName: text(),
  email: text().notNull(),
  address: text(),
  archivedAt: timestamp({ withTimezone: true })
})

// The printers of the workshop. Amounts in cents, durations in minutes, power
// in watts. The model's 80 characters are checked by the form schema. An
// archived printer (sold) keeps its row, with the time it was archived; null
// while it is active.
export const printers = pgTable("printers", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  model: text().notNull(),
  purchasePriceCents: integer().notNull(),
  upgradesCents: integer().notNull(),
  resaleValueCents: integer().notNull(),
  lifetimeMinutes: integer().notNull(),
  powerWatts: integer().notNull(),
  preheatMinutes: integer().notNull(),
  archivedAt: timestamp({ withTimezone: true })
})

// The wear parts of a printer (nozzle, bed, belts…), removed with it. Price in
// cents, lifetime and hours already done in minutes. The name's 80 characters
// are checked by the form schema.
export const wearParts = pgTable(
  "wear_parts",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    printerId: integer()
      .notNull()
      .references(() => printers.id, { onDelete: "cascade" }),
    name: text().notNull(),
    priceCents: integer().notNull(),
    lifetimeMinutes: integer().notNull(),
    usedMinutes: integer().notNull(),
    // When the part was added to a printer in service, on the application's
    // clock as a print: a print recorded before never counted on it. Null for a
    // part added with its printer.
    addedAt: timestamp({ withTimezone: true })
  },
  // A printer's parts move on with each print, and go with it.
  (table) => [index().on(table.printerId)]
)

// Each replacement of a wear part: the day and the price paid, in cents, and
// the part's counter (minutes) when it was replaced, before it restarts from 0.
// From the second replacement on, that counter is the time printed between two
// replacements: the part's real lifetime (INTENT.md, Imprimante). The moment
// it was recorded tells which counter a print's minutes went to.
export const wearPartReplacements = pgTable(
  "wear_part_replacements",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    wearPartId: integer()
      .notNull()
      .references(() => wearParts.id, { onDelete: "cascade" }),
    replacedOn: date({ mode: "string" }).notNull(),
    priceCents: integer().notNull(),
    usedMinutes: integer().notNull(),
    recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  // A part's replacements in the order they were recorded (deletePrint), and
  // gone with the part.
  (table) => [index().on(table.wearPartId, table.recordedAt)]
)

// A new spool's filament weight and alert threshold when none is entered (INTENT.md, Bobine).
export const defaultNetWeightGrams = 1000
export const defaultAlertThresholdGrams = 150

// The spools. Prices in cents, weights in whole grams; the color is the tint's
// hex code, its name the palette name or the one typed. An archived spool
// leaves the stock and keeps its row, with the time it was archived; null
// while it is in stock. A spool created from a G-code keeps the density of its
// filament profile, in thousandths of g/cm³, never typed; null for a spool
// entered by hand, whose density is then the profile's.
export const spools = pgTable("spools", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  material: text().notNull(),
  brand: text().notNull(),
  colorName: text().notNull(),
  color: text().notNull(),
  netWeightGrams: integer().notNull().default(defaultNetWeightGrams),
  purchasePriceCents: integer().notNull(),
  alertThresholdGrams: integer().notNull().default(defaultAlertThresholdGrams),
  densityThousandths: integer(),
  archivedAt: timestamp({ withTimezone: true })
})

// Each weighing of a spool: remaining = weighed weight - empty spool weight
// (INTENT.md, Bobine). The last one sets the remaining weight; weighedAt orders
// it against the prints recorded later. Weights in whole grams.
export const weighings = pgTable(
  "weighings",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    spoolId: integer()
      .notNull()
      .references(() => spools.id),
    weighedGrams: integer().notNull(),
    emptySpoolGrams: integer().notNull(),
    weighedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  // The last weighing of each spool (listLastWeighings).
  (table) => [index().on(table.spoolId.asc(), table.id.desc().nullsFirst())]
)

// A G-code imported from OrcaSlicer: the values read in it and its largest
// thumbnail, never the file itself (INTENT.md, Fichier tranché). Each value is a
// whole number at the scale the slicer writes it: filament in hundredths of mm,
// cm³ and g, print time in seconds, diameter in hundredths of mm, density in
// thousandths of g/cm³, layer height in µm. The thumbnail is a data URL, null
// when the G-code has none.
export const slicedFiles = pgTable("sliced_files", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  fileName: text().notNull(),
  slicer: text().notNull(),
  partName: text().notNull(),
  copies: integer().notNull(),
  filamentHundredthsMm: integer().notNull(),
  filamentHundredthsCm3: integer().notNull(),
  filamentHundredthsGrams: integer().notNull(),
  printSeconds: integer().notNull(),
  material: text().notNull(),
  brand: text().notNull(),
  colorCode: text().notNull(),
  diameterHundredthsMm: integer().notNull(),
  densityThousandths: integer().notNull(),
  printerModel: text().notNull(),
  supportsEnabled: boolean().notNull(),
  supportType: text().notNull(),
  layerHeightMicrons: integer().notNull(),
  infillPercent: integer().notNull(),
  wallLoops: integer().notNull(),
  thumbnail: text()
})

// The products of the catalog: a part sold again and again (INTENT.md, Produit
// du catalogue). Its plate's G-code is the sliced file it was read into; the
// labor minutes of each step are whole minutes, the real margin a whole
// percent. The name's 80 characters and the margin's 0 to 95 % are checked by
// the form schema. A product taken out of the catalog is archived: its archiving
// time is set, null while it is in the catalog.
export const products = pgTable("products", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  slicedFileId: integer()
    .notNull()
    .references(() => slicedFiles.id),
  designMinutes: integer().notNull(),
  slicerMinutes: integer().notNull(),
  launchMinutes: integer().notNull(),
  removalMinutes: integer().notNull(),
  finishingMinutes: integer().notNull(),
  qualityMinutes: integer().notNull(),
  realMarginPercent: integer().notNull(),
  archivedAt: timestamp({ withTimezone: true })
})

// A quote's status (INTENT.md, Cycle de vie d'un devis).
export type QuoteStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "declined"
  | "cancelled"

// A logo of the PDF header: a PNG or JPEG file and its type.
export type PdfLogo = { bytes: Buffer; mimeType: string }

// What the PDF of a quote showed of the settings when it was sent: the header
// of the workshop and the legal notices (INTENT.md, Cycle de vie).
export type SentPdfHeader = {
  header: {
    companyName: string | null
    companyAddress: string | null
    companySiret: string | null
    senderEmail: string | null
    companyPhone: string | null
  }
  legalNotice: string | null
}

// The quotes. Its number is D-AAAAMMJJ-NN: the day it was issued, in the time
// zone of the settings, and its rank that day (INTENT.md, Devis). Validity,
// deposit, lead time and minimum price are taken from the settings when it is
// created; rush surcharge and discount start at 0. Percentages are whole, the
// minimum price in cents. A sent quote keeps the moment its email left, an
// accepted or declined one the moment it was marked. The subject's 80 characters and the ranges of the
// adjustments are checked by the form schemas.
export const quotes = pgTable(
  "quotes",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    issuedOn: date({ mode: "string" }).notNull(),
    dayNumber: integer().notNull(),
    clientId: integer()
      .notNull()
      .references(() => clients.id),
    subject: text().notNull(),
    status: text().$type<QuoteStatus>().notNull().default("draft"),
    validityDays: integer().notNull(),
    depositPercent: integer().notNull(),
    leadTimeBusinessDays: integer().notNull(),
    rushSurchargePercent: integer().notNull().default(0),
    discountPercent: integer().notNull().default(0),
    minimumPriceCents: integer().notNull().default(0),
    // When its email left; null while it was never sent.
    sentAt: timestamp({ withTimezone: true }),
    // The header and the legal notices of its PDF when it was sent, shown
    // from then on whatever the settings say; null on a draft, and on a quote
    // sent before they were kept.
    sentPdfHeader: jsonb().$type<SentPdfHeader>(),
    // The logo of its PDF when it was sent, with its type; both null on a
    // draft, on a quote sent without a logo or before the logo was kept. Read
    // on its own, never with the quote (getSentLogo).
    sentLogo: bytea(),
    sentLogoMimeType: text(),
    // When it was cancelled; null while it is not.
    cancelledAt: timestamp({ withTimezone: true }),
    // The draft copied from it when it was modified after being sent, its
    // new version; null while it was never replaced, or once that draft was
    // deleted.
    replacedById: integer().references((): AnyPgColumn => quotes.id, {
      onDelete: "set null"
    }),
    // When it was marked accepted or declined; null before. An accepted
    // quote counts in the revenue of this month.
    decidedAt: timestamp({ withTimezone: true })
  },
  // The unique day and rank also orders the latest first; a client's quotes
  // are read by client; a deleted draft is unset from the quote it replaced.
  (table) => [
    unique().on(table.issuedOn, table.dayNumber),
    index().on(table.clientId),
    index().on(table.replacedById)
  ]
)

// The last rank given each day: a quote number is never given twice, even
// once its draft is deleted.
export const quoteDayCounters = pgTable("quote_day_counters", {
  day: date({ mode: "string" }).primaryKey(),
  lastNumber: integer().notNull()
})

// The lines of a quote, removed with it. A one-off part: its G-code (sliced
// file), spool, printer, designation, quantity, real margin in whole percent,
// labor minutes of each step and other costs in cents. Then what the quote was
// calculated with, kept so that a setting changed later changes nothing
// (INTENT.md, Cycle de vie): the spool's name and the printer's model, the
// filament counted (hundredths of g), the plates and the time of one plate
// (seconds) as counted, each cost in cents and the hourly rate of each labor
// step. A line calculated before the failures were counted keeps 0 for them.
// A line made from a product of the catalog keeps that product (null for a
// one-off part): its minutes are the product's, shown without being typed.
export const quoteLines = pgTable(
  "quote_lines",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    quoteId: integer()
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    productId: integer().references(() => products.id),
    slicedFileId: integer()
      .notNull()
      .references(() => slicedFiles.id),
    spoolId: integer()
      .notNull()
      .references(() => spools.id),
    printerId: integer()
      .notNull()
      .references(() => printers.id),
    name: text().notNull(),
    quantity: integer().notNull(),
    realMarginPercent: integer().notNull(),
    designMinutes: integer().notNull(),
    slicerMinutes: integer().notNull(),
    launchMinutes: integer().notNull(),
    removalMinutes: integer().notNull(),
    finishingMinutes: integer().notNull(),
    qualityMinutes: integer().notNull(),
    otherCostsCents: integer().notNull(),
    spoolName: text().notNull(),
    printerModel: text().notNull(),
    filamentHundredthsGrams: integer().notNull(),
    plates: integer().notNull(),
    plateSeconds: integer().notNull(),
    filamentCents: integer().notNull(),
    electricityCents: integer().notNull(),
    machineWearCents: integer().notNull(),
    consumablesCents: integer().notNull(),
    fixedCostsCents: integer().notNull(),
    failuresCents: integer().notNull().default(0),
    laborRateDesignCents: integer().notNull(),
    laborRateSlicerCents: integer().notNull(),
    laborRateLaunchCents: integer().notNull(),
    laborRateRemovalCents: integer().notNull(),
    laborRateFinishingCents: integer().notNull(),
    laborRateQualityCents: integer().notNull()
  },
  // A quote's lines are read with it and go with it.
  (table) => [index().on(table.quoteId)]
)

// The prints of an accepted quote (INTENT.md, Impression): one plate run of a
// line, on a spool, on a day of the calendar, its real weight in whole grams,
// and whether it failed. It keeps the minutes added to the wear parts of the
// line's printer (the plate's time read in the G-code) and its cost in cents
// (filament weighed × price per kg, electricity and machine wear of one
// plate), and the moment it was recorded, which orders it against the
// weighings of its spool.
export const prints = pgTable(
  "prints",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    quoteLineId: integer()
      .notNull()
      .references(() => quoteLines.id, { onDelete: "cascade" }),
    spoolId: integer()
      .notNull()
      .references(() => spools.id),
    printedOn: date({ mode: "string" }).notNull(),
    grams: integer().notNull(),
    failed: boolean().notNull(),
    minutes: integer().notNull(),
    costCents: integer().notNull(),
    recordedAt: timestamp({ withTimezone: true }).notNull()
  },
  // A line's prints are read with it and go with it; a month's prints are
  // read by day.
  (table) => [index().on(table.quoteLineId), index().on(table.printedOn)]
)
