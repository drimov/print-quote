import { eq, sql } from "drizzle-orm"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Effect, Layer } from "effect"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from "vite-plus/test"

import { Database, openDatabase, type Db } from "@/data/database"
import * as Real from "@/data/quotes.repository"
import * as Fake from "@/data/quotes.repository.fake"
import {
  clients,
  printers,
  products,
  quotes,
  slicedFiles,
  spools
} from "@/data/schema"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { jpegLogoBytes, pngLogoBytes } from "@/services/__tests__/logo-fixtures"

// The test database (TEST_DATABASE_URL), migrated once; the quotes are emptied
// before each test. A quote needs a client, and its line a sliced file, a
// spool and a printer, and maybe a product: they are added once, for both
// implementations.
let db: Db
let references: {
  clientId: number
  otherClientId: number
  slicedFileId: number
  spoolId: number
  printerId: number
  productId: number
}
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
  await migrate(db, { migrationsFolder: "drizzle" })
  const [client] = await db
    .insert(clients)
    .values({ company: "Garage Moreau", email: "contact@garage-moreau.fr" })
    .returning()
  const [otherClient] = await db
    .insert(clients)
    .values({
      company: "Boutique Tactical Lyon",
      email: "commandes@tactical-lyon.fr"
    })
    .returning()
  const [file] = await db.insert(slicedFiles).values(sampleValues).returning()
  const [spool] = await db
    .insert(spools)
    .values({
      material: "PETG",
      brand: "Prusament",
      colorName: "orange",
      color: "#f2701d",
      purchasePriceCents: 2999
    })
    .returning()
  const [printer] = await db
    .insert(printers)
    .values({
      model: "Voron 2.4 350",
      purchasePriceCents: 165000,
      upgradesCents: 0,
      resaleValueCents: 0,
      lifetimeMinutes: 8000 * 60,
      powerWatts: 180,
      preheatMinutes: 0
    })
    .returning()
  const [product] = await db
    .insert(products)
    .values({
      name: "Silencieux",
      slicedFileId: file?.id ?? 0,
      designMinutes: 0,
      slicerMinutes: 10,
      launchMinutes: 5,
      removalMinutes: 3,
      finishingMinutes: 5,
      qualityMinutes: 2,
      realMarginPercent: 50
    })
    .returning()
  if (!client || !otherClient || !file || !spool || !printer || !product)
    throw new Error("The references were not added")
  references = {
    clientId: client.id,
    otherClientId: otherClient.id,
    slicedFileId: file.id,
    spoolId: spool.id,
    printerId: printer.id,
    productId: product.id
  }
})
afterAll(() => db.$client.end())

const quote = (issuedOn: string): Real.NewQuote => ({
  issuedOn,
  clientId: references.clientId,
  subject: "Supports de téléphone",
  validityDays: 30,
  depositPercent: 30,
  leadTimeBusinessDays: 10,
  rushSurchargePercent: 0,
  discountPercent: 0,
  minimumPriceCents: 1500
})

// The header and the legal notices of the settings when a quote is sent.
const pdfHeader: Real.SentPdfHeader = {
  header: {
    companyName: "Atelier Dupont 3D",
    companyAddress: "12 rue des Imprimeurs, 69002 Lyon",
    companySiret: "123 456 789 00012",
    senderEmail: "devis@atelier-dupont.fr",
    companyPhone: "04 72 00 00 00"
  },
  legalNotice: "Entreprise individuelle, dispensée d’immatriculation au RCS."
}

const line = (): Real.NewQuoteLine => ({
  productId: null,
  slicedFileId: references.slicedFileId,
  spoolId: references.spoolId,
  printerId: references.printerId,
  name: "phone-stand",
  quantity: 10,
  realMarginPercent: 50,
  designMinutes: 0,
  slicerMinutes: 10,
  launchMinutes: 5,
  removalMinutes: 3,
  finishingMinutes: 5,
  qualityMinutes: 2,
  otherCostsCents: 0,
  spoolName: "PETG Prusament orange",
  printerModel: "Voron 2.4 350",
  filamentHundredthsGrams: 5670,
  plates: 5,
  plateSeconds: 7512,
  filamentCents: 170,
  electricityCents: 12,
  machineWearCents: 250,
  consumablesCents: 104,
  fixedCostsCents: 1460,
  failuresCents: 95,
  laborRateDesignCents: 3000,
  laborRateSlicerCents: 3000,
  laborRateLaunchCents: 3000,
  laborRateRemovalCents: 3000,
  laborRateFinishingCents: 3000,
  laborRateQualityCents: 6000
})

const implementations = [
  {
    name: "real",
    repository: Real,
    reset: () =>
      db.execute(
        sql`truncate table prints, quote_lines, quotes, quote_day_counters restart identity`
      ),
    send: (id: number) =>
      db.update(quotes).set({ status: "sent" }).where(eq(quotes.id, id))
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetQuotesFake(),
    send: async (id: number) => Fake.setFakeQuoteStatus(id, "sent")
  }
] as const

describe.each(implementations)(
  "quotes repository ($name)",
  ({ repository, reset, send }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no quote for a day and rank never given", async () => {
      expect(await run(repository.getQuote("2026-12-09", 1))).toBeUndefined()
    })

    it("adds a draft with its line, the first of its day", async () => {
      const rank = await run(repository.addQuote(quote("2026-12-09"), line()))

      expect(rank).toBe(1)
      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        id: expect.any(Number),
        ...quote("2026-12-09"),
        dayNumber: 1,
        status: "draft",
        sentAt: null,
        sentPdfHeader: null,
        cancelledAt: null,
        replacedById: null,
        decidedAt: null,
        lines: [
          { id: expect.any(Number), quoteId: expect.any(Number), ...line() }
        ]
      })
    })

    it("keeps the product of the catalog a line was made from", async () => {
      await run(
        repository.addQuote(quote("2026-12-09"), {
          ...line(),
          productId: references.productId
        })
      )

      const found = await run(repository.getQuote("2026-12-09", 1))
      expect(found?.lines.map((each) => each.productId)).toEqual([
        references.productId
      ])
    })

    it("gives the next rank of the day, and starts again at 1 the next day", async () => {
      const first = await run(repository.addQuote(quote("2026-12-09"), line()))
      const second = await run(
        repository.addQuote(quote("2026-12-09"), { ...line(), quantity: 2 })
      )
      const nextDay = await run(
        repository.addQuote(quote("2026-12-10"), line())
      )

      expect([first, second, nextDay]).toEqual([1, 2, 1])
      const found = await run(repository.getQuote("2026-12-09", 2))
      expect(found?.lines.map((each) => each.quantity)).toEqual([2])
      expect(found?.lines[0]?.quoteId).toBe(found?.id)
    })

    it("updates the adjustments of a quote, and nothing else", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const first = await run(repository.getQuote("2026-12-09", 1))
      if (!first) throw new Error("The quote was not added")

      await run(
        repository.updateQuoteAdjustments(first.id, {
          rushSurchargePercent: 20,
          discountPercent: 10,
          depositPercent: 50,
          leadTimeBusinessDays: 15,
          validityDays: 45
        })
      )

      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        ...first,
        rushSurchargePercent: 20,
        discountPercent: 10,
        depositPercent: 50,
        leadTimeBusinessDays: 15,
        validityDays: 45
      })
      expect(await run(repository.getQuote("2026-12-09", 2))).toMatchObject(
        quote("2026-12-09")
      )
    })

    it("updates the client and the subject of a quote, and nothing else", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const first = await run(repository.getQuote("2026-12-09", 1))
      if (!first) throw new Error("The quote was not added")

      await run(
        repository.updateQuoteDetails(first.id, {
          clientId: references.otherClientId,
          subject: "Pièces de rechange"
        })
      )

      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        ...first,
        clientId: references.otherClientId,
        subject: "Pièces de rechange"
      })
      expect(await run(repository.getQuote("2026-12-09", 2))).toMatchObject(
        quote("2026-12-09")
      )
    })

    it("updates the given columns of a line, and nothing else", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const first = await run(repository.getQuote("2026-12-09", 1))
      const [firstLine] = first?.lines ?? []
      if (!firstLine) throw new Error("The line was not added")

      await run(
        repository.updateQuoteLine(firstLine.id, {
          otherCostsCents: 1250,
          finishingMinutes: 12,
          filamentCents: 340
        })
      )

      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        ...first,
        lines: [
          {
            ...firstLine,
            otherCostsCents: 1250,
            finishingMinutes: 12,
            filamentCents: 340
          }
        ]
      })
      const second = await run(repository.getQuote("2026-12-09", 2))
      expect(second?.lines).toEqual([
        { id: expect.any(Number), quoteId: second?.id, ...line() }
      ])
    })

    it("updates the adjustments of a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")
      const adjustments = {
        rushSurchargePercent: 20,
        discountPercent: 10,
        depositPercent: 50,
        leadTimeBusinessDays: 15,
        validityDays: 45
      }

      expect(
        await run(repository.updateQuoteAdjustments(draft.id, adjustments))
      ).toBe(true)

      await send(draft.id)
      expect(
        await run(
          repository.updateQuoteAdjustments(draft.id, {
            ...adjustments,
            discountPercent: 0
          })
        )
      ).toBe(false)
      expect(
        (await run(repository.getQuote("2026-12-09", 1)))?.discountPercent
      ).toBe(10)
    })

    it("updates the client and the subject of a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")
      const details = {
        clientId: references.otherClientId,
        subject: "Pièces de rechange"
      }

      expect(await run(repository.updateQuoteDetails(draft.id, details))).toBe(
        true
      )

      await send(draft.id)
      expect(
        await run(
          repository.updateQuoteDetails(draft.id, {
            ...details,
            subject: "Autre objet"
          })
        )
      ).toBe(false)
      expect((await run(repository.getQuote("2026-12-09", 1)))?.subject).toBe(
        "Pièces de rechange"
      )
    })

    it("updates a line of a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      const [draftLine] = draft?.lines ?? []
      if (!draft || !draftLine) throw new Error("The line was not added")

      expect(
        await run(
          repository.updateQuoteLine(draftLine.id, { otherCostsCents: 1250 })
        )
      ).toBe(true)

      await send(draft.id)
      expect(
        await run(
          repository.updateQuoteLine(draftLine.id, { otherCostsCents: 0 })
        )
      ).toBe(false)
      expect(
        (await run(repository.getQuote("2026-12-09", 1)))?.lines[0]
          ?.otherCostsCents
      ).toBe(1250)
      expect(
        await run(repository.updateQuoteLine(9999, { otherCostsCents: 0 }))
      ).toBe(false)
    })

    it("marks a draft sent at its moment with the header of its PDF, a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")
      expect(draft).toMatchObject({
        status: "draft",
        sentAt: null,
        sentPdfHeader: null
      })
      const sentAt = new Date("2026-12-10T08:30:00Z")

      expect(
        await run(repository.markQuoteSent(draft.id, sentAt, pdfHeader, null))
      ).toBe(true)
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        status: "sent",
        sentAt,
        sentPdfHeader: pdfHeader
      })

      expect(
        await run(
          repository.markQuoteSent(
            draft.id,
            new Date("2026-12-11T08:30:00Z"),
            { ...pdfHeader, legalNotice: null },
            null
          )
        )
      ).toBe(false)
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        sentAt,
        sentPdfHeader: pdfHeader
      })
    })

    it("keeps the logo of the PDF sent with the quote, apart from the quote it reads", async () => {
      const png = { bytes: pngLogoBytes, mimeType: "image/png" }
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      const other = await run(repository.getQuote("2026-12-09", 2))
      if (!draft || !other) throw new Error("The quotes were not added")
      expect(await run(repository.getSentLogo(draft.id))).toBeUndefined()

      await run(
        repository.markQuoteSent(
          draft.id,
          new Date("2026-12-10T08:30:00Z"),
          pdfHeader,
          png
        )
      )
      // A quote no longer a draft keeps the logo it was sent with.
      await run(
        repository.markQuoteSent(
          draft.id,
          new Date("2026-12-11T08:30:00Z"),
          pdfHeader,
          { bytes: jpegLogoBytes, mimeType: "image/jpeg" }
        )
      )
      await run(
        repository.markQuoteSent(
          other.id,
          new Date("2026-12-10T08:30:00Z"),
          pdfHeader,
          null
        )
      )

      expect(await run(repository.getSentLogo(draft.id))).toEqual(png)
      expect(await run(repository.getSentLogo(other.id))).toBeUndefined()
      // The quote read for the screens never carries the logo's bytes.
      const sent = await run(repository.getQuote("2026-12-09", 1))
      expect(sent).not.toHaveProperty("sentLogo")
      expect((await run(repository.listQuotes))[0]).not.toHaveProperty(
        "sentLogo"
      )
    })

    it("keeps no sent logo on the draft copy of a modified quote", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const sent = await run(repository.getQuote("2026-12-09", 1))
      if (!sent) throw new Error("The quote was not added")
      await run(
        repository.markQuoteSent(
          sent.id,
          new Date("2026-12-09T10:00:00Z"),
          pdfHeader,
          { bytes: pngLogoBytes, mimeType: "image/png" }
        )
      )

      await run(
        repository.replaceSentQuote(
          sent.id,
          "2026-12-10",
          new Date("2026-12-10T08:30:00Z")
        )
      )

      const copy = await run(repository.getQuote("2026-12-10", 1))
      if (!copy) throw new Error("The quote was not copied")
      expect(await run(repository.getSentLogo(copy.id))).toBeUndefined()
      expect(await run(repository.getSentLogo(sent.id))).toBeDefined()
    })

    it("marks a sent quote accepted or declined at its moment, a sent one only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const first = await run(repository.getQuote("2026-12-09", 1))
      const second = await run(repository.getQuote("2026-12-09", 2))
      if (!first || !second) throw new Error("The quotes were not added")
      const decidedAt = new Date("2026-12-12T15:00:00Z")

      expect(
        await run(repository.markQuoteDecided(first.id, "accepted", decidedAt))
      ).toBe(false)
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        status: "draft",
        decidedAt: null
      })

      await send(first.id)
      await send(second.id)
      expect(
        await run(repository.markQuoteDecided(first.id, "accepted", decidedAt))
      ).toBe(true)
      expect(
        await run(repository.markQuoteDecided(second.id, "declined", decidedAt))
      ).toBe(true)
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        status: "accepted",
        decidedAt
      })
      expect(await run(repository.getQuote("2026-12-09", 2))).toMatchObject({
        status: "declined",
        decidedAt
      })

      expect(
        await run(
          repository.markQuoteDecided(
            first.id,
            "declined",
            new Date("2026-12-13T15:00:00Z")
          )
        )
      ).toBe(false)
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        status: "accepted",
        decidedAt
      })
    })

    it("adds a line to a draft, after its lines, and gives back its id", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")

      const lineId = await run(
        repository.addQuoteLine(draft.id, {
          ...line(),
          name: "cable-clip",
          productId: references.productId
        })
      )

      const found = await run(repository.getQuote("2026-12-09", 1))
      expect(found?.lines).toEqual([
        draft.lines[0],
        {
          ...line(),
          id: lineId,
          quoteId: draft.id,
          name: "cable-clip",
          productId: references.productId
        }
      ])
      // The other quote keeps its only line.
      expect(
        (await run(repository.getQuote("2026-12-09", 2)))?.lines
      ).toHaveLength(1)
    })

    it("adds a line to a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")

      await send(draft.id)
      expect(
        await run(repository.addQuoteLine(draft.id, line()))
      ).toBeUndefined()
      expect(
        (await run(repository.getQuote("2026-12-09", 1)))?.lines
      ).toHaveLength(1)
      expect(await run(repository.addQuoteLine(9999, line()))).toBeUndefined()
    })

    it("lists no quote when there is none", async () => {
      expect(await run(repository.listQuotes)).toEqual([])
      expect(
        await run(repository.listClientQuotes(references.clientId))
      ).toEqual([])
    })

    it("lists every quote with its lines, the latest first", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(
        repository.addQuote(
          { ...quote("2026-12-09"), clientId: references.otherClientId },
          { ...line(), quantity: 2 }
        )
      )
      await run(repository.addQuote(quote("2026-12-10"), line()))

      const listed = await run(repository.listQuotes)

      expect(
        listed.map((each) => [each.issuedOn, each.dayNumber, each.clientId])
      ).toEqual([
        ["2026-12-10", 1, references.clientId],
        ["2026-12-09", 2, references.otherClientId],
        ["2026-12-09", 1, references.clientId]
      ])
      expect(listed[1]).toEqual(await run(repository.getQuote("2026-12-09", 2)))
      expect(listed[1]?.lines.map((each) => each.quantity)).toEqual([2])
    })

    it("lists a client's quotes only, the latest first", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(
        repository.addQuote(
          { ...quote("2026-12-09"), clientId: references.otherClientId },
          line()
        )
      )
      await run(repository.addQuote(quote("2026-12-10"), line()))

      const listed = await run(repository.listClientQuotes(references.clientId))

      expect(listed.map((each) => [each.issuedOn, each.dayNumber])).toEqual([
        ["2026-12-10", 1],
        ["2026-12-09", 1]
      ])
      expect(listed[0]).toEqual(await run(repository.getQuote("2026-12-10", 1)))
    })

    it("cancels the sent quotes whose validity ended before the day, those only, at this moment, and says how many", async () => {
      const cancelledAt = new Date("2027-01-09T07:00:00Z")
      // Issued on 9 December 2026, valid 30 days: until 8 January 2027.
      for (let rank = 1; rank <= 3; rank++)
        await run(repository.addQuote(quote("2026-12-09"), line()))
      const [sent, otherSent] = await Promise.all(
        [1, 2].map((rank) => run(repository.getQuote("2026-12-09", rank)))
      )
      if (!sent || !otherSent) throw new Error("The quotes were not added")
      await send(sent.id)
      await send(otherSent.id)
      await run(
        repository.markQuoteDecided(
          otherSent.id,
          "accepted",
          new Date("2026-12-12T15:00:00Z")
        )
      )
      const statuses = async () =>
        Promise.all(
          [1, 2, 3].map(
            async (rank) =>
              (await run(repository.getQuote("2026-12-09", rank)))?.status
          )
        )

      expect(
        await run(repository.cancelExpiredQuotes("2027-01-08", cancelledAt))
      ).toBe(0)
      expect(await statuses()).toEqual(["sent", "accepted", "draft"])

      expect(
        await run(repository.cancelExpiredQuotes("2027-01-09", cancelledAt))
      ).toBe(1)
      expect(await statuses()).toEqual(["cancelled", "accepted", "draft"])
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        ...quote("2026-12-09"),
        decidedAt: null,
        cancelledAt,
        replacedById: null
      })
      for (const rank of [2, 3])
        expect(
          (await run(repository.getQuote("2026-12-09", rank)))?.cancelledAt
        ).toBeNull()

      expect(
        await run(repository.cancelExpiredQuotes("2027-01-09", cancelledAt))
      ).toBe(0)
    })

    it("replaces a sent quote with a draft copy of the day, its lines as they are and no header kept, and cancels it", async () => {
      await run(
        repository.addQuote(
          {
            ...quote("2026-12-09"),
            rushSurchargePercent: 20,
            discountPercent: 5
          },
          line()
        )
      )
      const sent = await run(repository.getQuote("2026-12-09", 1))
      if (!sent) throw new Error("The quote was not added")
      await run(
        repository.addQuoteLine(sent.id, {
          ...line(),
          name: "cable-clip",
          productId: references.productId,
          otherCostsCents: 250
        })
      )
      const sentAt = new Date("2026-12-09T10:00:00Z")
      await run(repository.markQuoteSent(sent.id, sentAt, pdfHeader, null))
      const before = await run(repository.getQuote("2026-12-09", 1))
      if (!before) throw new Error("The quote was not sent")
      await run(repository.addQuote(quote("2026-12-10"), line()))
      const cancelledAt = new Date("2026-12-10T08:30:00Z")

      const rank = await run(
        repository.replaceSentQuote(sent.id, "2026-12-10", cancelledAt)
      )

      expect(rank).toBe(2)
      const copy = await run(repository.getQuote("2026-12-10", 2))
      const {
        id: _id,
        issuedOn: _issuedOn,
        dayNumber: _dayNumber,
        status: _status,
        lines,
        ...copied
      } = before
      expect(copy).toEqual({
        ...copied,
        id: expect.any(Number),
        issuedOn: "2026-12-10",
        dayNumber: 2,
        status: "draft",
        sentAt: null,
        sentPdfHeader: null,
        cancelledAt: null,
        replacedById: null,
        lines: lines.map((each) => ({
          ...each,
          id: expect.any(Number),
          quoteId: copy?.id
        }))
      })
      expect(copy?.lines.map((each) => each.id)).not.toContain(lines[0]?.id)
      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        ...before,
        status: "cancelled",
        cancelledAt,
        replacedById: copy?.id
      })
    })

    it("replaces a sent quote only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")
      const cancelledAt = new Date("2026-12-10T08:30:00Z")

      expect(
        await run(
          repository.replaceSentQuote(draft.id, "2026-12-10", cancelledAt)
        )
      ).toBeUndefined()
      expect(await run(repository.getQuote("2026-12-10", 1))).toBeUndefined()
      expect((await run(repository.getQuote("2026-12-09", 1)))?.status).toBe(
        "draft"
      )

      await send(draft.id)
      expect(
        await run(
          repository.replaceSentQuote(draft.id, "2026-12-10", cancelledAt)
        )
      ).toBe(1)
      expect(
        await run(
          repository.replaceSentQuote(draft.id, "2026-12-10", cancelledAt)
        )
      ).toBeUndefined()
      expect(
        await run(repository.replaceSentQuote(9999, "2026-12-10", cancelledAt))
      ).toBeUndefined()
      // A refused replacement takes no rank of the day.
      expect(await run(repository.addQuote(quote("2026-12-10"), line()))).toBe(
        2
      )
    })

    it("gives the day and the rank of a quote", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const second = await run(repository.getQuote("2026-12-09", 2))
      if (!second) throw new Error("The quote was not added")

      expect(await run(repository.getQuoteDay(second.id))).toEqual({
        issuedOn: "2026-12-09",
        dayNumber: 2
      })
      expect(await run(repository.getQuoteDay(9999))).toBeUndefined()
    })

    it("deletes a draft with its lines, and nothing else", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const first = await run(repository.getQuote("2026-12-09", 1))
      if (!first) throw new Error("The quote was not added")
      await run(
        repository.addQuoteLine(first.id, { ...line(), name: "cable-clip" })
      )
      const second = await run(repository.getQuote("2026-12-09", 2))

      expect(await run(repository.deleteDraftQuote(first.id))).toBe(true)

      expect(await run(repository.getQuote("2026-12-09", 1))).toBeUndefined()
      const left = await run(repository.listQuotes)
      expect(left).toEqual([second])
      expect(
        left.flatMap((each) => each.lines).map((each) => each.quoteId)
      ).not.toContain(first.id)
    })

    it("deletes a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const sent = await run(repository.getQuote("2026-12-09", 1))
      if (!sent) throw new Error("The quote was not added")
      await send(sent.id)

      expect(await run(repository.deleteDraftQuote(sent.id))).toBe(false)
      expect(await run(repository.getQuote("2026-12-09", 1))).toEqual({
        ...sent,
        status: "sent"
      })
      expect(await run(repository.deleteDraftQuote(9999))).toBe(false)
    })

    it("never gives the rank of a deleted draft again", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const second = await run(repository.getQuote("2026-12-09", 2))
      if (!second) throw new Error("The quote was not added")
      await run(repository.deleteDraftQuote(second.id))

      expect(await run(repository.addQuote(quote("2026-12-09"), line()))).toBe(
        3
      )
      expect(await run(repository.getQuote("2026-12-09", 2))).toBeUndefined()
      expect(
        (await run(repository.getQuote("2026-12-09", 3)))?.lines
      ).toHaveLength(1)
    })

    it("deletes the draft copy of a replaced quote, which stays cancelled without pointing to it", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const sent = await run(repository.getQuote("2026-12-09", 1))
      if (!sent) throw new Error("The quote was not added")
      await send(sent.id)
      const cancelledAt = new Date("2026-12-10T08:30:00Z")
      await run(repository.replaceSentQuote(sent.id, "2026-12-10", cancelledAt))
      const copy = await run(repository.getQuote("2026-12-10", 1))
      if (!copy) throw new Error("The quote was not replaced")

      expect(await run(repository.deleteDraftQuote(copy.id))).toBe(true)

      expect(await run(repository.getQuote("2026-12-10", 1))).toBeUndefined()
      expect(await run(repository.getQuote("2026-12-09", 1))).toMatchObject({
        status: "cancelled",
        cancelledAt,
        replacedById: null
      })
    })

    it("reprices the lines of a draft, in one go, and nothing else", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      if (!draft) throw new Error("The quote was not added")
      const secondId = await run(repository.addQuoteLine(draft.id, line()))
      const [first] = draft.lines
      if (!first || secondId === undefined)
        throw new Error("The lines were not added")

      expect(
        await run(
          repository.repriceQuoteLines(draft.id, [
            { id: first.id, laborRateSlicerCents: 9000, filamentCents: 340 },
            { id: secondId, electricityCents: 24 }
          ])
        )
      ).toBe(true)

      expect((await run(repository.getQuote("2026-12-09", 1)))?.lines).toEqual([
        { ...first, laborRateSlicerCents: 9000, filamentCents: 340 },
        { ...first, id: secondId, electricityCents: 24 }
      ])
      const other = await run(repository.getQuote("2026-12-09", 2))
      expect(other?.lines).toEqual([
        { id: expect.any(Number), quoteId: other?.id, ...line() }
      ])
    })

    it("reprices the lines of a draft only, and says whether it did", async () => {
      await run(repository.addQuote(quote("2026-12-09"), line()))
      await run(repository.addQuote(quote("2026-12-09"), line()))
      const draft = await run(repository.getQuote("2026-12-09", 1))
      const other = await run(repository.getQuote("2026-12-09", 2))
      const [draftLine] = draft?.lines ?? []
      const [otherLine] = other?.lines ?? []
      if (!draft || !other || !draftLine || !otherLine)
        throw new Error("The lines were not added")

      // A line of another quote is never changed.
      expect(
        await run(
          repository.repriceQuoteLines(draft.id, [
            { id: otherLine.id, filamentCents: 1 }
          ])
        )
      ).toBe(true)
      expect(
        (await run(repository.getQuote("2026-12-09", 2)))?.lines[0]
          ?.filamentCents
      ).toBe(otherLine.filamentCents)

      await send(draft.id)
      expect(
        await run(
          repository.repriceQuoteLines(draft.id, [
            { id: draftLine.id, filamentCents: 1 }
          ])
        )
      ).toBe(false)
      expect(
        (await run(repository.getQuote("2026-12-09", 1)))?.lines[0]
          ?.filamentCents
      ).toBe(draftLine.filamentCents)
      expect(await run(repository.repriceQuoteLines(9999, []))).toBe(false)
    })
  }
)
