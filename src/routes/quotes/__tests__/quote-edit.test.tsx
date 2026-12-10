import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { useState } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { quoteHeaderExample } from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import {
  resetSettingsFake,
  saveQuoteHeader
} from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { formatCents } from "@/lib/format"
import { labels } from "@/lib/labels"
import {
  disabledFakeMailerLayer,
  failFakeMails,
  fakeMailerLayer,
  fakeSentMails,
  resetMailerFake
} from "@/lib/mailer.fake"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { markQuoteSent, sendQuote } from "@/services/quote-email.service"
import type { QuoteEmailFields } from "@/services/quote-email.validator"
import { getQuotePdf } from "@/services/quote-pdf.service"
import {
  adjustQuote,
  createQuote,
  editQuote,
  editQuoteLine,
  getQuote,
  listQuoteChoices,
  reviseQuote,
  setLineMinutes,
  type QuoteChoices,
  type QuoteView
} from "@/services/quotes.service"
import type {
  LaborMinutesFields,
  QuoteAdjustmentsFields,
  QuoteDetailsFields,
  QuoteLineChangesFields
} from "@/services/quotes.validator"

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
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

// Read on 12 December 2026, before the end of validity of the quotes sent
// here: they stay sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

const number = "D-20261209-01"

const printer = {
  purchasePriceCents: 160000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  preheatMinutes: 0
}
const spool = {
  brand: "Prusament",
  netWeightGrams: 1000,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null
}

let otherClientId: number

// A draft of 10 pieces on the PETG spool and the Voron; a PLA spool at twice
// the price, a Bambu printer and another client to choose instead.
async function createDraft() {
  resetQuotesFake()
  resetSettingsFake({
    ...laborRatesExample,
    ...quoteDefaultsExample,
    currency: "EUR",
    timeZone: "Europe/Paris"
  })
  resetPrintersFake([
    { ...printer, model: "Voron 2.4 350", powerWatts: 200 },
    { ...printer, model: "Bambu X1C", powerWatts: 400 }
  ])
  resetSpoolsFake([
    {
      ...spool,
      id: 1,
      material: "PETG",
      colorName: "orange",
      color: "#f2701d",
      purchasePriceCents: 2500
    },
    {
      ...spool,
      id: 2,
      material: "PLA",
      colorName: "noir",
      color: "#000000",
      purchasePriceCents: 5000
    }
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
  otherClientId = await run(
    addClient({
      company: "Boutique Tactical Lyon",
      contactLastName: null,
      contactFirstName: null,
      email: "commandes@tactical-lyon.fr",
      address: null
    })
  )
  const file = await run(
    addSlicedFile({
      ...sampleValues,
      copies: 4,
      filamentHundredthsGrams: 8000,
      printSeconds: 7200
    })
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
}

const readQuote = async (): Promise<QuoteView> => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

// The server functions, run on the fakes.
const adjustQuoteFn = vi.fn(
  (quoteNumber: string, adjustments: QuoteAdjustmentsFields) =>
    runResultOnFakes(adjustQuote(quoteNumber, adjustments))
)
const editQuoteFn = vi.fn((quoteNumber: string, details: QuoteDetailsFields) =>
  runResultOnFakes(editQuote(quoteNumber, details))
)
const editQuoteLineFn = vi.fn(
  (quoteNumber: string, lineId: number, changes: QuoteLineChangesFields) =>
    runResultOnFakes(editQuoteLine(quoteNumber, lineId, changes))
)
const setLineMinutesFn = vi.fn(
  (quoteNumber: string, lineId: number, minutes: LaborMinutesFields) =>
    runResultOnFakes(setLineMinutes(quoteNumber, lineId, minutes))
)

const sendQuoteFn = vi.fn((quoteNumber: string, email: QuoteEmailFields) =>
  runResultOnFakes(
    sendQuote(quoteNumber, email).pipe(Effect.provide(fakeMailerLayer))
  )
)

// The server without any email configured.
const markQuoteSentFn = vi.fn((quoteNumber: string) =>
  runResultOnFakes(
    markQuoteSent(quoteNumber).pipe(Effect.provide(disabledFakeMailerLayer))
  )
)

const reviseQuoteFn = vi.fn((quoteNumber: string) =>
  runResultOnFakes(reviseQuote(quoteNumber))
)

const money = (cents: number) => formatCents(cents, "EUR")

const repricedMessage =
  "Pièce enregistrée, recalculée avec les réglages actuels."

async function renderQuote(quote?: QuoteView, { withoutEmail = false } = {}) {
  const choices: QuoteChoices = await run(listQuoteChoices)
  return renderScreen(
    <QuoteDetailScreen
      quote={quote ?? (await readQuote())}
      pdf={(await run(getQuotePdf(number)))!}
      choices={choices}
      adjustQuote={adjustQuoteFn}
      editQuote={editQuoteFn}
      editQuoteLine={editQuoteLineFn}
      setLineMinutes={setLineMinutesFn}
      sendQuote={sendQuoteFn}
      markQuoteSent={withoutEmail ? markQuoteSentFn : undefined}
      reviseQuote={reviseQuoteFn}
      deleteQuote={vi.fn()}
      recalculateQuote={vi.fn()}
      decideQuote={vi.fn()}
    />
  )
}

const details = () =>
  within(screen.getByRole("region", { name: "Client et objet du devis" }))
const piece = () => within(screen.getByRole("region", { name: /phone-stand/ }))
const labor = () =>
  within(screen.getByRole("region", { name: "Main-d’œuvre, par étape" }))
const adjustments = () =>
  within(screen.getByRole("region", { name: "Ajustements du devis" }))

async function choose(label: string, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }))
  fireEvent.keyDown(await screen.findByRole("option", { name: option }), {
    key: "Enter"
  })
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: label }).textContent).toContain(
      option
    )
  )
}

const typeIn = (
  panel: ReturnType<typeof within>,
  label: string,
  text: string
) => fireEvent.change(panel.getByLabelText(label), { target: { value: text } })

const save = (panel: ReturnType<typeof within>) =>
  fireEvent.click(panel.getByRole("button", { name: "Enregistrer" }))

const costRow = (label: string) =>
  screen.getByText(label, { selector: "td" }).closest("tr")?.textContent

beforeEach(async () => {
  for (const fn of [
    adjustQuoteFn,
    editQuoteFn,
    editQuoteLineFn,
    setLineMinutesFn,
    sendQuoteFn,
    markQuoteSentFn,
    reviseQuoteFn
  ])
    fn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  await createDraft()
})
afterEach(cleanup)

describe("QuoteDetailScreen, editing a line of a draft", () => {
  it("saves another spool, another printer and other costs, and the line is recalculated", async () => {
    const before = await readQuote()
    await renderQuote(before)

    await choose("Bobine", "PLA Prusament noir")
    await choose("Imprimante", "Bambu X1C")
    typeIn(piece(), "Autres coûts", "12,50 €")
    save(piece())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(repricedMessage)
    )
    expect(editQuoteLineFn).toHaveBeenCalledWith(number, 1, {
      spoolId: 2,
      printerId: 2,
      otherCostsCents: 1250,
      quantity: 10,
      realMarginPercent: 50
    })
    const after = await readQuote()
    expect(after.lines[0]).toMatchObject({
      spoolName: "PLA Prusament noir",
      printerModel: "Bambu X1C",
      otherCostsCents: 1250
    })
    expect(after.lines[0]?.costPriceCents).toBeGreaterThan(
      (before.lines[0]?.costPriceCents ?? 0) + 1250
    )
    expect(after.totalCents).toBeGreaterThan(before.totalCents)
  })

  it("shows the recalculated cost price and price of the line", async () => {
    await runResultOnFakes(
      editQuoteLine(number, 1, {
        spoolId: 2,
        printerId: 1,
        otherCostsCents: 1250,
        quantity: 10,
        realMarginPercent: 50
      })
    )
    const quote = await readQuote()
    const line = quote.lines[0]
    if (!line) throw new Error("No line")
    await renderQuote(quote)

    expect(costRow("Filament")).toBe(`Filament${money(1000)}`)
    expect(costRow("Autres coûts")).toBe(`Autres coûts${money(1250)}`)
    expect(costRow("Coût de revient")).toBe(
      `Coût de revient${money(line.costPriceCents)}`
    )
    expect(
      piece().getByText(money(line.salePriceCents), { selector: "dd" })
    ).toBeTruthy()
    expect(
      screen.getByRole("combobox", { name: "Bobine" }).textContent
    ).toContain("PLA Prusament noir")
    expect(
      (piece().getByLabelText("Autres coûts") as HTMLInputElement).value
    ).toBe(money(1250))
  })

  it("refuses negative or unreadable other costs, and sends nothing", async () => {
    await renderQuote()

    typeIn(piece(), "Autres coûts", "-5 €")
    save(piece())
    expect(
      await piece().findByText("Les autres coûts valent 0 ou plus.")
    ).toBeTruthy()

    typeIn(piece(), "Autres coûts", "douze")
    save(piece())
    expect(
      await piece().findByText("Montant invalide, par exemple 12,50 €.")
    ).toBeTruthy()
    expect(
      piece().getByLabelText("Autres coûts").getAttribute("aria-invalid")
    ).toBe("true")
    expect(editQuoteLineFn).not.toHaveBeenCalled()
  })

  it("refuses to save a line whose spool is archived until one in service is chosen", async () => {
    const choices: QuoteChoices = await run(listQuoteChoices)
    await renderScreen(
      <QuoteDetailScreen
        quote={await readQuote()}
        pdf={(await run(getQuotePdf(number)))!}
        choices={{
          ...choices,
          spools: choices.spools.filter((each) => each.id !== 1)
        }}
        adjustQuote={adjustQuoteFn}
        editQuote={editQuoteFn}
        editQuoteLine={editQuoteLineFn}
        setLineMinutes={setLineMinutesFn}
        sendQuote={sendQuoteFn}
        reviseQuote={reviseQuoteFn}
        deleteQuote={vi.fn()}
        recalculateQuote={vi.fn()}
        decideQuote={vi.fn()}
      />
    )

    await choose("Imprimante", "Bambu X1C")
    save(piece())
    expect(await piece().findByText("Choisissez la bobine.")).toBeTruthy()
    expect(editQuoteLineFn).not.toHaveBeenCalled()
  })

  it("refuses to save a line whose printer is archived until one in service is chosen", async () => {
    const choices: QuoteChoices = await run(listQuoteChoices)
    await renderScreen(
      <QuoteDetailScreen
        quote={await readQuote()}
        pdf={(await run(getQuotePdf(number)))!}
        choices={{
          ...choices,
          printers: choices.printers.filter((each) => each.id !== 1)
        }}
        adjustQuote={adjustQuoteFn}
        editQuote={editQuoteFn}
        editQuoteLine={editQuoteLineFn}
        setLineMinutes={setLineMinutesFn}
        sendQuote={sendQuoteFn}
        reviseQuote={reviseQuoteFn}
        deleteQuote={vi.fn()}
        recalculateQuote={vi.fn()}
        decideQuote={vi.fn()}
      />
    )

    await choose("Bobine", "PLA Prusament noir")
    save(piece())
    expect(await piece().findByText("Choisissez l’imprimante.")).toBeTruthy()
    expect(editQuoteLineFn).not.toHaveBeenCalled()
  })

  it("keeps the minutes typed but not saved when the spool is saved", async () => {
    const choices: QuoteChoices = await run(listQuoteChoices)
    const first = await readQuote()
    const pdf = (await run(getQuotePdf(number)))!
    // The quote is read again after a save, as the router does.
    function Reloading() {
      const [quote, setQuote] = useState(first)
      return (
        <QuoteDetailScreen
          quote={quote}
          pdf={pdf}
          choices={choices}
          adjustQuote={adjustQuoteFn}
          editQuote={editQuoteFn}
          editQuoteLine={async (...args) => {
            const result = await editQuoteLineFn(...args)
            setQuote(await readQuote())
            return result
          }}
          setLineMinutes={setLineMinutesFn}
          sendQuote={sendQuoteFn}
          reviseQuote={reviseQuoteFn}
          deleteQuote={vi.fn()}
          recalculateQuote={vi.fn()}
          decideQuote={vi.fn()}
        />
      )
    }
    await renderScreen(<Reloading />)

    typeIn(labor(), "Finition", "40")
    await choose("Bobine", "PLA Prusament noir")
    save(piece())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(repricedMessage)
    )
    await waitFor(async () =>
      expect(piece().getByLabelText("Bobine").textContent).toContain(
        "PLA Prusament noir"
      )
    )
    expect((labor().getByLabelText("Finition") as HTMLInputElement).value).toBe(
      "40"
    )
  })

  it("saves another quantity and another real margin, and the line is recalculated", async () => {
    const before = await readQuote()
    await renderQuote(before)

    typeIn(piece(), "Quantité", "20")
    typeIn(piece(), "Marge réelle", "60 %")
    save(piece())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(repricedMessage)
    )
    expect(editQuoteLineFn).toHaveBeenCalledWith(number, 1, {
      spoolId: 1,
      printerId: 1,
      otherCostsCents: 0,
      quantity: 20,
      realMarginPercent: 60
    })
    const after = await readQuote()
    expect(after.lines[0]).toMatchObject({
      quantity: 20,
      plates: 5,
      realMarginPercent: 60
    })
    expect(after.lines[0]?.costPriceCents).toBeGreaterThan(
      before.lines[0]?.costPriceCents ?? 0
    )
    expect(after.totalCents).toBeGreaterThan(before.totalCents)
  })

  it("refuses a quantity outside 1 to 999 or a real margin above 95 %, and sends nothing", async () => {
    await renderQuote()

    typeIn(piece(), "Quantité", "1000")
    typeIn(piece(), "Marge réelle", "96 %")
    save(piece())
    expect(
      await piece().findByText("La quantité va de 1 à 999, en nombre entier.")
    ).toBeTruthy()
    expect(piece().getByText("La marge réelle va de 0 à 95 %.")).toBeTruthy()

    typeIn(piece(), "Quantité", "2,5")
    typeIn(piece(), "Marge réelle", "beaucoup")
    save(piece())
    expect(
      await piece().findByText("La quantité va de 1 à 999, en nombre entier.")
    ).toBeTruthy()
    expect(piece().getByText("La marge réelle va de 0 à 95 %.")).toBeTruthy()
    for (const label of ["Quantité", "Marge réelle"])
      expect(
        piece().getByLabelText(label).getAttribute("aria-invalid"),
        label
      ).toBe("true")
    expect(editQuoteLineFn).not.toHaveBeenCalled()
  })

  it("saves the quantity of a product's line, its real margin the product's, without a field", async () => {
    const quote = await readQuote()
    const line = quote.lines[0]
    if (!line) throw new Error("No line")
    await renderQuote({
      ...quote,
      lines: [{ ...line, fromProduct: true, laborEditable: false }]
    })

    expect(
      (piece().getByLabelText("Marge réelle") as HTMLInputElement).readOnly
    ).toBe(true)
    typeIn(piece(), "Quantité", "20")
    save(piece())

    await waitFor(() =>
      expect(editQuoteLineFn).toHaveBeenCalledWith(number, 1, {
        spoolId: 1,
        printerId: 1,
        otherCostsCents: 0,
        quantity: 20,
        realMarginPercent: 50
      })
    )
  })

  it("says when only the real margin or the other costs are saved, without a recalculation", async () => {
    await renderQuote()

    typeIn(piece(), "Marge réelle", "60 %")
    typeIn(piece(), "Autres coûts", "5")
    save(piece())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Pièce enregistrée.")
    )
    expect((await readQuote()).lines[0]?.realMarginPercent).toBe(60)
  })

  it("saves the labor minutes of a one-off part, and the labor is recalculated", async () => {
    const before = await readQuote()
    await renderQuote(before)

    typeIn(labor(), "Design et réparation", "30 min")
    typeIn(labor(), "Finition", "10")
    save(labor())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Minutes enregistrées.")
    )
    expect(setLineMinutesFn).toHaveBeenCalledWith(number, 1, {
      designMinutes: 30,
      slicerMinutes: 10,
      launchMinutes: 5,
      removalMinutes: 3,
      finishingMinutes: 10,
      qualityMinutes: 2
    })
    const laborCents = (quote: QuoteView) =>
      quote.lines[0]?.costs.find((cost) => cost.item === "labor")?.amountCents
    // + 30 min of design, + 5 min on each of the 10 pieces, at 30 €/h.
    expect(laborCents(await readQuote())).toBe(
      (laborCents(before) ?? 0) + 1500 + 2500
    )
  })

  it("refuses a negative or a non-whole number of minutes, and sends nothing", async () => {
    await renderQuote()

    typeIn(labor(), "Lancement", "-5 min")
    typeIn(labor(), "Finition", "2,5")
    save(labor())

    expect(
      await labor().findByText(
        "Les minutes valent 0 ou plus, en nombre entier."
      )
    ).toBeTruthy()
    expect(
      labor().getByText("Nombre de minutes invalide, par exemple 10 min.")
    ).toBeTruthy()
    expect(
      labor().getByLabelText("Finition").getAttribute("aria-invalid")
    ).toBe("true")
    expect(setLineMinutesFn).not.toHaveBeenCalled()
  })

  it("shows the error of a quote that is no longer a draft", async () => {
    await renderQuote()
    setFakeQuoteStatus(1, "sent")

    typeIn(piece(), "Autres coûts", "5")
    save(piece())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })
})

describe("QuoteDetailScreen, editing the client, the subject and the validity of a draft", () => {
  it("saves another client and another subject", async () => {
    await renderQuote()

    await choose("Client", "Boutique Tactical Lyon")
    typeIn(details(), "Objet", "Pièces de rechange")
    save(details())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Devis enregistré.")
    )
    expect(editQuoteFn).toHaveBeenCalledWith(number, {
      clientId: otherClientId,
      subject: "Pièces de rechange"
    })
    expect(await readQuote()).toMatchObject({
      clientName: "Boutique Tactical Lyon",
      subject: "Pièces de rechange"
    })
  })

  it("refuses an empty subject or one of more than 80 characters, and sends nothing", async () => {
    await renderQuote()

    typeIn(details(), "Objet", "   ")
    save(details())

    expect(
      await details().findByText(
        "L’objet est obligatoire, 80 caractères au plus."
      )
    ).toBeTruthy()
    expect(editQuoteFn).not.toHaveBeenCalled()
  })

  it("saves the validity with the adjustments, and the end of validity follows", async () => {
    await renderQuote()

    typeIn(adjustments(), "Validité", "45 jours")
    save(adjustments())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Ajustements enregistrés.")
    )
    expect(adjustQuoteFn).toHaveBeenCalledWith(
      number,
      expect.objectContaining({ validityDays: 45 })
    )
    expect(await readQuote()).toMatchObject({
      validityDays: 45,
      validUntil: "2027-01-23"
    })
  })

  it("refuses a validity outside 1 to 365 days or unreadable, and sends nothing", async () => {
    await renderQuote()

    typeIn(adjustments(), "Validité", "0 jour")
    save(adjustments())
    expect(
      await adjustments().findByText("La validité va de 1 à 365 jours.")
    ).toBeTruthy()

    typeIn(adjustments(), "Validité", "un mois")
    save(adjustments())
    expect(
      await adjustments().findByText(
        "Nombre de jours invalide, par exemple 30 jours."
      )
    ).toBeTruthy()
    expect(adjustQuoteFn).not.toHaveBeenCalled()
  })

  it("shows a quote that is no longer a draft without saving anything", async () => {
    setFakeQuoteStatus(1, "sent")
    await renderQuote()

    expect(
      (details().getByLabelText("Objet") as HTMLInputElement).disabled
    ).toBe(true)
    for (const label of ["Quantité", "Marge réelle", "Autres coûts"])
      expect(
        (piece().getByLabelText(label) as HTMLInputElement).disabled,
        label
      ).toBe(true)
    expect(
      (adjustments().getByLabelText("Validité") as HTMLInputElement).disabled
    ).toBe(true)
    for (const panel of [details(), piece(), labor(), adjustments()])
      expect(panel.queryByRole("button", { name: "Enregistrer" })).toBeNull()
    expect(labor().queryByRole("textbox")).toBeNull()
  })
})

describe("QuoteDetailScreen, sending a draft to the client", () => {
  beforeEach(async () => {
    resetMailerFake()
    await run(saveQuoteHeader(quoteHeaderExample))
  })

  const emailDialog = () => within(screen.getByRole("dialog"))

  async function openEmail() {
    await renderQuote()
    fireEvent.click(
      within(screen.getByRole("complementary")).getByRole("button", {
        name: "Envoyer au client"
      })
    )
    await screen.findByRole("dialog")
  }

  const sendButton = () =>
    emailDialog().getByRole("button", { name: "Envoyer" })

  it("sends the prefilled subject and message, as edited, to the client of the quote", async () => {
    await openEmail()
    const to = emailDialog().getByLabelText("À") as HTMLInputElement
    expect(to.value).toBe("contact@garage-moreau.fr")
    expect(to.readOnly).toBe(true)
    expect(
      (emailDialog().getByLabelText("Objet") as HTMLInputElement).value
    ).toBe("Devis D-20261209-01 : Supports de téléphone")
    const message = (
      emailDialog().getByLabelText("Message") as HTMLTextAreaElement
    ).value
    expect(message).toContain(
      "Vous trouverez ci-joint notre devis pour Supports de téléphone."
    )

    typeIn(emailDialog(), "Objet", "Votre devis D-20261209-01")
    typeIn(emailDialog(), "Message", `${message}\nÀ bientôt.`)
    fireEvent.click(sendButton())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Devis envoyé à contact@garage-moreau.fr."
      )
    )
    expect(sendQuoteFn).toHaveBeenCalledWith(number, {
      subject: "Votre devis D-20261209-01",
      message: `${message}\nÀ bientôt.`
    })
    expect(fakeSentMails()).toMatchObject([
      {
        from: { address: quoteHeaderExample.senderEmail },
        to: "contact@garage-moreau.fr",
        subject: "Votre devis D-20261209-01",
        attachments: [{ filename: "D-20261209-01.pdf" }]
      }
    ])
    expect((await readQuote()).status).toBe("sent")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("keeps the draft and shows the error when the email does not leave, then sends it on a new try", async () => {
    failFakeMails(true)
    await openEmail()

    fireEvent.click(sendButton())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.MailNotSent)
    )
    expect((await readQuote()).status).toBe("draft")
    expect(screen.getByRole("dialog")).toBeTruthy()

    failFakeMails(false)
    fireEvent.click(sendButton())

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Devis envoyé à contact@garage-moreau.fr."
      )
    )
    expect((await readQuote()).status).toBe("sent")
    expect(fakeSentMails()).toHaveLength(1)
  })

  it("asks for the sender address when the settings have none", async () => {
    await run(saveQuoteHeader({ ...quoteHeaderExample, senderEmail: null }))
    await openEmail()

    fireEvent.click(sendButton())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.MissingSenderEmail)
    )
    expect((await readQuote()).status).toBe("draft")
  })

  it("refuses an empty subject or message before sending", async () => {
    await openEmail()

    typeIn(emailDialog(), "Objet", " ")
    typeIn(emailDialog(), "Message", "")
    fireEvent.click(sendButton())

    expect(
      await emailDialog().findByText(
        "L’objet est obligatoire, 200 caractères au plus."
      )
    ).toBeTruthy()
    expect(
      emailDialog().getByText(
        "Le message est obligatoire, 2 000 caractères au plus."
      )
    ).toBeTruthy()
    expect(sendQuoteFn).not.toHaveBeenCalled()
  })
})

describe("QuoteDetailScreen, marking a draft sent without any email configured", () => {
  const summary = () => within(screen.getByRole("complementary"))
  const bottomBar = () =>
    within(screen.getByRole("region", { name: "Résumé du devis" }))

  beforeEach(() => resetMailerFake())

  it("offers « Marquer envoyé » instead of « Envoyer au client », in the summary and the bottom bar", async () => {
    await renderQuote(undefined, { withoutEmail: true })

    for (const panel of [summary(), bottomBar()]) {
      expect(panel.getByRole("button", { name: "Marquer envoyé" })).toBeTruthy()
      expect(
        panel.queryByRole("button", { name: "Envoyer au client" })
      ).toBeNull()
    }
    expect(
      summary().getByRole("button", { name: "Aperçu du PDF" })
    ).toBeTruthy()
  })

  it("marks the draft sent without any dialog nor email", async () => {
    await renderQuote(undefined, { withoutEmail: true })

    fireEvent.click(summary().getByRole("button", { name: "Marquer envoyé" }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(`${number} marqué envoyé.`)
    )
    expect(markQuoteSentFn).toHaveBeenCalledWith(number)
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(sendQuoteFn).not.toHaveBeenCalled()
    expect(fakeSentMails()).toEqual([])
    expect((await readQuote()).status).toBe("sent")
  })

  it("shows the error of a quote that is no longer a draft", async () => {
    await renderQuote(undefined, { withoutEmail: true })
    setFakeQuoteStatus(1, "cancelled")

    fireEvent.click(summary().getByRole("button", { name: "Marquer envoyé" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("offers the PDF instead of « Renvoyer par email » on a sent quote", async () => {
    setFakeQuoteStatus(1, "sent")
    await renderQuote(undefined, { withoutEmail: true })

    expect(
      summary().queryByRole("button", { name: "Renvoyer par email" })
    ).toBeNull()
    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(
      dialog
        .getByRole("link", { name: "Télécharger le PDF" })
        .getAttribute("href")
    ).toBe(`/quotes/${number}/pdf`)
  })
})

describe("QuoteDetailScreen, modifying a sent quote", () => {
  const summary = () => within(screen.getByRole("complementary"))

  it("cancels the sent quote with « Modifier » and opens its draft copy, with a new number", async () => {
    setFakeQuoteStatus(1, "sent")
    const { router } = await renderQuote()

    fireEvent.click(summary().getByRole("button", { name: "Modifier" }))

    await waitFor(() => expect(reviseQuoteFn).toHaveBeenCalledWith(number))
    const revised = await reviseQuoteFn.mock.results[0]?.value
    const copy: string = revised.value
    expect(copy).toMatch(/^D-\d{8}-\d{2}$/)
    expect(copy).not.toBe(number)
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        `${number} annulé. Brouillon ${copy} créé pour le modifier, à renvoyer.`
      )
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/quotes/${copy}`)
    )
    expect((await readQuote()).status).toBe("cancelled")
    expect((await run(getQuote(copy)))?.status).toBe("draft")
  })

  it("reads the copy once, by the navigation: never a second reload behind it", async () => {
    setFakeQuoteStatus(1, "sent")
    const { router } = await renderQuote()
    const invalidate = vi.spyOn(router, "invalidate")

    fireEvent.click(summary().getByRole("button", { name: "Modifier" }))

    await waitFor(() =>
      expect(router.state.location.pathname).not.toBe(`/quotes/${number}`)
    )
    await waitFor(() => expect(router.state.status).toBe("idle"))
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("shows the error of a quote that is no longer sent, and stays on it", async () => {
    setFakeQuoteStatus(1, "sent")
    const { router } = await renderQuote()
    setFakeQuoteStatus(1, "accepted")

    fireEvent.click(summary().getByRole("button", { name: "Modifier" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotSent)
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe("/")
  })

  it("says which version replaces a cancelled quote, with a link to it", async () => {
    setFakeQuoteStatus(1, "sent")
    const copy = await run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse("2026-12-10T10:00:00Z"))
        return yield* Effect.orDie(reviseQuote(number))
      }).pipe(Effect.provide(TestClock.layer()))
    )
    await renderQuote()

    const note = screen.getByText(/^Annulé le/)
    expect(note.textContent).toBe(`Annulé le 10 déc. : remplacé par ${copy}.`)
    expect(
      within(note).getByRole("link", { name: copy }).getAttribute("href")
    ).toBe(`/quotes/${copy}`)
    expect(summary().queryByRole("button", { name: "Modifier" })).toBeNull()
  })
})
