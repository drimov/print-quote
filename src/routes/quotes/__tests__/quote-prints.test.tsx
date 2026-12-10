import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { fakePrintRows, resetPrintsFake } from "@/data/prints.repository.fake"
import {
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { formatCents } from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  deletePrint,
  getQuotePrints,
  recordPrint,
  type QuotePrints
} from "@/services/prints.service"
import type { PrintFields } from "@/services/prints.validator"
import { getQuotePdf } from "@/services/quote-pdf.service"
import {
  createQuote,
  getQuote,
  listQuoteChoices,
  type QuoteView
} from "@/services/quotes.service"

vi.mock(
  "@/data/prints.repository",
  () => import("@/data/prints.repository.fake")
)
vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import {
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

const number = "D-20261209-01"
// The day the printer records the prints, frozen.
const now = "2026-12-10T17:00:00Z"

const atNow = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.parse(now))
    return yield* effect
  }).pipe(Effect.provide(TestClock.layer()))

// A quote of 10 phone stands (4 a plate, 11,34 g a plate), created on
// 9 December 2026, then accepted; a spool of PETG and one of PLA.
async function createAcceptedQuote() {
  resetQuotesFake()
  resetPrintsFake()
  resetSettingsFake({
    ...laborRatesExample,
    ...quoteDefaultsExample,
    currency: "EUR",
    timeZone: "Europe/Paris"
  })
  resetPrintersFake([
    {
      model: "Voron 2.4 350",
      purchasePriceCents: 160000,
      upgradesCents: 0,
      resaleValueCents: 0,
      lifetimeMinutes: 8000 * 60,
      powerWatts: 200,
      preheatMinutes: 0
    }
  ])
  const petg = {
    id: 1,
    material: "PETG",
    brand: "Prusament",
    colorName: "orange",
    color: "#f2701d",
    netWeightGrams: 1000,
    purchasePriceCents: 2500,
    alertThresholdGrams: 150,
    densityThousandths: null,
    archivedAt: null
  }
  resetSpoolsFake([
    petg,
    { ...petg, id: 2, material: "ASA", brand: "Polymaker", colorName: "noir" }
  ])
  resetSlicedFilesFake()
  resetClientsFake()
  const clientId = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: null
    })
  )
  const file = await run(
    addSlicedFile({ ...sampleValues, copies: 4, printSeconds: 7200 })
  )
  await run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
      return yield* Effect.orDie(
        createQuote({
          clientId,
          subject: "Supports de téléphone",
          slicedFileId: file.id,
          spoolId: 1,
          printerId: 1,
          name: "phone-stand",
          quantity: 10,
          realMarginPercent: 50
        })
      )
    }).pipe(Effect.provide(TestClock.layer()))
  )
  setFakeQuoteStatus(1, "accepted")
}

const readQuote = async (): Promise<QuoteView> => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

const readPrints = async (): Promise<QuotePrints> => {
  const prints = await run(atNow(getQuotePrints(number)))
  if (!prints) throw new Error("No quote")
  return prints
}

// The server function, run on the fakes on 10 December 2026.
const recordPrintFn = vi.fn((quoteNumber: string, fields: PrintFields) =>
  runResultOnFakes(atNow(recordPrint(quoteNumber, fields)))
)

// The server function that deletes a print, run on the fakes.
const deletePrintFn = vi.fn((quoteNumber: string, printId: number) =>
  run(deletePrint(quoteNumber, printId))
)

const renderQuote = async () =>
  renderScreen(
    <QuoteDetailScreen
      quote={await readQuote()}
      pdf={(await run(getQuotePdf(number)))!}
      choices={await run(listQuoteChoices)}
      prints={await readPrints()}
      adjustQuote={vi.fn()}
      editQuote={vi.fn()}
      editQuoteLine={vi.fn()}
      setLineMinutes={vi.fn()}
      sendQuote={vi.fn()}
      decideQuote={vi.fn()}
      reviseQuote={vi.fn()}
      deleteQuote={vi.fn()}
      recalculateQuote={vi.fn()}
      recordPrint={recordPrintFn}
      deletePrint={deletePrintFn}
    />
  )

const summary = () => within(screen.getByRole("complementary"))
const dialog = () => within(screen.getByRole("dialog"))

async function openDialog() {
  await renderQuote()
  fireEvent.click(
    summary().getByRole("button", { name: "Enregistrer une impression" })
  )
  await screen.findByRole("dialog")
}

const typeWeight = (text: string) =>
  fireEvent.change(dialog().getByLabelText("Filament utilisé"), {
    target: { value: text }
  })

const save = () =>
  fireEvent.click(
    dialog().getByRole("button", { name: "Enregistrer et déduire" })
  )

beforeEach(async () => {
  recordPrintFn.mockClear()
  deletePrintFn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  await createAcceptedQuote()
})
afterEach(cleanup)

describe("QuoteDetailScreen, recording a print", () => {
  it("opens with today, the first piece, its spool, the weight of a plate and a succeeded print", async () => {
    await openDialog()

    expect(
      dialog().getByRole("heading", { name: "Enregistrer une impression" })
    ).toBeTruthy()
    expect((dialog().getByLabelText("Date") as HTMLInputElement).value).toBe(
      "2026-12-10"
    )
    expect(
      dialog().getByRole("combobox", { name: "Pièce" }).textContent
    ).toContain("phone-stand")
    expect(
      dialog().getByRole("combobox", { name: "Bobine utilisée" }).textContent
    ).toContain("PETG Prusament orange, 1 000 g")
    expect(
      (dialog().getByLabelText("Filament utilisé") as HTMLInputElement).value
    ).toBe("11 g")
    expect(
      dialog()
        .getByRole("button", { name: "Réussie" })
        .getAttribute("aria-pressed")
    ).toBe("true")
  })

  it("records a succeeded print with its values and says its weight is deducted", async () => {
    await openDialog()
    typeWeight("95 g")
    save()

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "95 g déduits de la bobine PETG Prusament orange."
      )
    )
    expect(recordPrintFn).toHaveBeenCalledWith(number, {
      quoteLineId: 1,
      spoolId: 1,
      printedOn: "2026-12-10",
      grams: 95,
      failed: false
    })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBe(null))
  })

  it("records a failed print on another spool and day, with the cost of the month's failed prints", async () => {
    await openDialog()
    fireEvent.change(dialog().getByLabelText("Date"), {
      target: { value: "2026-12-08" }
    })
    fireEvent.click(dialog().getByRole("combobox", { name: "Bobine utilisée" }))
    fireEvent.keyDown(
      await screen.findByRole("option", {
        name: "ASA Polymaker noir, 1 000 g"
      }),
      { key: "Enter" }
    )
    typeWeight("95")
    fireEvent.click(dialog().getByRole("button", { name: "Ratée" }))
    save()

    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(recordPrintFn).toHaveBeenCalledWith(number, {
      quoteLineId: 1,
      spoolId: 2,
      printedOn: "2026-12-08",
      grams: 95,
      failed: true
    })
    const cost = fakePrintRows()[0]?.costCents ?? 0
    expect(cost).toBeGreaterThan(0)
    expect(toast.success).toHaveBeenCalledWith(
      `Impression ratée enregistrée : 95 g déduits de la bobine ASA Polymaker noir. Impressions ratées de décembre : ${formatCents(cost)}.`
    )
  })

  it("refuses an empty, unreadable or zero weight and sends nothing", async () => {
    await openDialog()

    typeWeight("")
    save()
    expect(
      await dialog().findByText("Poids obligatoire, par exemple 95 g.")
    ).toBeTruthy()

    typeWeight("beaucoup")
    save()
    expect(
      await dialog().findByText("Poids invalide, par exemple 95 g.")
    ).toBeTruthy()

    typeWeight("0 g")
    save()
    expect(
      await dialog().findByText("Le poids réel doit être supérieur à 0.")
    ).toBeTruthy()
    expect(recordPrintFn).not.toHaveBeenCalled()
  })

  it("refuses a day that is not a real date", async () => {
    await openDialog()
    fireEvent.change(dialog().getByLabelText("Date"), {
      target: { value: "" }
    })
    save()

    expect(await dialog().findByText("Date invalide.")).toBeTruthy()
    expect(recordPrintFn).not.toHaveBeenCalled()
  })

  it("shows the error of a quote no longer accepted, and keeps the dialog open", async () => {
    await openDialog()
    setFakeQuoteStatus(1, "cancelled")
    save()

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotAccepted)
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeTruthy()
  })
})

describe("QuoteDetailScreen, recorded prints", () => {
  it("lists the prints under « Impressions enregistrées »", async () => {
    await runResultOnFakes(
      atNow(
        recordPrint(number, {
          quoteLineId: 1,
          spoolId: 1,
          printedOn: "2026-12-10",
          grams: 95,
          failed: false
        })
      )
    )
    await runResultOnFakes(
      atNow(
        recordPrint(number, {
          quoteLineId: 1,
          spoolId: 2,
          printedOn: "2026-12-11",
          grams: 40,
          failed: true
        })
      )
    )
    await renderQuote()

    const list = within(
      screen.getByRole("region", { name: "Impressions enregistrées" })
    )
    expect(
      // The text of each print, before its « Supprimer ».
      list
        .getAllByRole("listitem")
        .map((item) => item.firstElementChild?.textContent)
    ).toEqual([
      "10 déc. : phone-stand, 95 g de PETG, réussie",
      "11 déc. : phone-stand, 40 g d’ASA, ratée"
    ])
  })

  it("shows no list before the first print", async () => {
    await renderQuote()

    expect(
      screen.queryByRole("region", { name: "Impressions enregistrées" })
    ).toBe(null)
  })
})

describe("QuoteDetailScreen, deleting a print", () => {
  const recordOne = (changes: Partial<PrintFields> = {}) =>
    runResultOnFakes(
      atNow(
        recordPrint(number, {
          quoteLineId: 1,
          spoolId: 1,
          printedOn: "2026-12-10",
          grams: 95,
          failed: false,
          ...changes
        })
      )
    )

  const items = () =>
    within(
      screen.getByRole("region", { name: "Impressions enregistrées" })
    ).getAllByRole("listitem")

  const deleteButton = (index: number) => {
    const item = items()[index]
    if (!item) throw new Error("No print")
    return within(item).getByRole("button", { name: "Supprimer" })
  }

  it("offers « Supprimer » on each recorded print", async () => {
    await recordOne()
    await recordOne({ grams: 40, failed: true, printedOn: "2026-12-11" })
    await renderQuote()

    expect(items().map((_, index) => deleteButton(index))).toHaveLength(2)
  })

  it("deletes the print and says its weight went back to the spool", async () => {
    await recordOne()
    await recordOne({ spoolId: 2, grams: 40, printedOn: "2026-12-11" })
    await renderQuote()

    fireEvent.click(deleteButton(1))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Impression supprimée : 40 g rendus à la bobine ASA Polymaker noir."
      )
    )
    expect(deletePrintFn).toHaveBeenCalledWith(number, 2)
    expect(fakePrintRows().map((print) => print.id)).toEqual([1])
  })

  it("says the spool keeps the weight of its last weighing, weighed after the print", async () => {
    await recordOne()
    await renderQuote()
    resetSpoolsFake(
      [
        {
          id: 1,
          material: "PETG",
          brand: "Prusament",
          colorName: "orange",
          color: "#f2701d",
          netWeightGrams: 1000,
          purchasePriceCents: 2500,
          alertThresholdGrams: 150,
          densityThousandths: null,
          archivedAt: null
        }
      ],
      [
        {
          id: 1,
          spoolId: 1,
          weighedGrams: 1100,
          emptySpoolGrams: 250,
          weighedAt: new Date("2026-12-10T18:00:00Z")
        }
      ]
    )

    fireEvent.click(deleteButton(0))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Impression supprimée : la bobine PETG Prusament orange garde le poids de sa dernière pesée."
      )
    )
  })

  it("shows the generic message when the deletion fails", async () => {
    await recordOne()
    await renderQuote()
    deletePrintFn.mockRejectedValueOnce(new Error("Network"))

    fireEvent.click(deleteButton(0))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(unexpectedError)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })
})
