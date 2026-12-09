import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  fakePrinterRows,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import { CurrencyProvider } from "@/routes/-components/currency"
import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import {
  addPrinter,
  listPrinters,
  type PrinterInput
} from "@/services/printers.service"

vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const voron: PrinterInput = {
  model: "Voron 2.4 350",
  purchasePriceCents: 165000,
  upgradesCents: 25000,
  resaleValueCents: 40000,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
}

const save = vi.fn((input: PrinterInput) => run(addPrinter(input)))

async function renderPrinters() {
  const printers = await run(listPrinters)
  return renderScreen(<PrintersScreen printers={printers} addPrinter={save} />)
}

async function openForm() {
  fireEvent.click(
    screen.getByRole("button", { name: "Ajouter une imprimante" })
  )
  const dialog = await screen.findByRole("dialog")
  expect(within(dialog).getByText("Nouvelle imprimante")).toBeTruthy()
  return within(dialog)
}

function fill(form: ReturnType<typeof within>, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values))
    fireEvent.change(form.getByLabelText(label), { target: { value } })
}

const required = {
  Modèle: "Voron 2.4 350",
  "Prix d’achat": "1 650",
  "Durée de vie": "8 000 h",
  "Puissance moyenne": "180 W"
}

beforeEach(() => {
  resetPrintersFake([voron])
  save.mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

describe("PrintersScreen", () => {
  it("shows each printer with its values and hourly depreciation", async () => {
    await renderPrinters()

    expect(screen.getByRole("heading", { name: "Imprimantes" })).toBeTruthy()
    const card = within(
      screen
        .getByRole("heading", { name: "Voron 2.4 350" })
        .closest("article") as HTMLElement
    )
    const values = [
      ["Prix d’achat", "1 650,00 €"],
      ["Améliorations", "250,00 €"],
      ["Valeur de revente", "400,00 €"],
      ["Durée de vie", "8 000 h"],
      ["Puissance moyenne", "180 W"],
      ["Préchauffage", "10 min"]
    ]
    for (const [label, value] of values)
      expect((card.getByLabelText(label) as HTMLInputElement).value).toBe(value)
    expect(card.getByText("0,19 €/h")).toBeTruthy()
    expect(card.getByText(/: amortissement 0,19 €\/h$/)).toBeTruthy()
    expect(card.queryByText("Pièce d’usure")).toBeNull()
  })

  it("shows the amounts in the currency of the settings", async () => {
    const printers = await run(listPrinters)
    await renderScreen(
      <CurrencyProvider currency="CHF">
        <PrintersScreen printers={printers} addPrinter={save} />
      </CurrencyProvider>
    )

    const card = within(
      screen
        .getByRole("heading", { name: "Voron 2.4 350" })
        .closest("article") as HTMLElement
    )
    expect(
      (card.getByLabelText("Prix d’achat") as HTMLInputElement).value
    ).toBe("1 650,00 CHF")
    expect(card.getByText("0,19 CHF/h")).toBeTruthy()
  })

  it("invites to add a printer when there is none", async () => {
    resetPrintersFake()
    await renderPrinters()

    expect(
      screen.getByText(
        "Aucune imprimante. Ajoutez la vôtre : son prix, sa durée de vie et ses pièces d’usure donnent le coût machine par heure."
      )
    ).toBeTruthy()
  })

  it("opens the archives, empty until printers can be archived", async () => {
    await renderPrinters()

    fireEvent.click(screen.getByRole("button", { name: "Archives (0)" }))
    expect(screen.getByRole("heading", { name: "Archives" })).toBeTruthy()
  })

  describe("new printer form", () => {
    it("adds a printer, then confirms", async () => {
      resetPrintersFake()
      await renderPrinters()
      const form = await openForm()

      fill(form, {
        ...required,
        Améliorations: "250",
        "Valeur de revente": "400,00 €",
        Préchauffage: "10 min"
      })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Imprimante ajoutée.")
      )
      expect(save).toHaveBeenCalledWith(voron)
      expect(fakePrinterRows()).toEqual([{ id: 1, ...voron }])
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    })

    it("counts an empty optional field as 0", async () => {
      await renderPrinters()
      const form = await openForm()

      fill(form, required)
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(save).toHaveBeenCalledWith({
          ...voron,
          upgradesCents: 0,
          resaleValueCents: 0,
          preheatMinutes: 0
        })
      )
    })

    it.each([
      ["an empty model", ""],
      ["a model of more than 80 characters", "M".repeat(81)]
    ])("refuses %s without saving", async (_case, model) => {
      await renderPrinters()
      const form = await openForm()

      fill(form, { ...required, Modèle: model })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(
        await form.findByText(
          "Le modèle est obligatoire, 80 caractères au plus."
        )
      ).toBeTruthy()
      expect(save).not.toHaveBeenCalled()
    })

    it.each([
      ["Prix d’achat", "0", "Le prix d’achat doit être supérieur à 0."],
      ["Durée de vie", "0 h", "La durée de vie doit être supérieure à 0."],
      ["Puissance moyenne", "-10 W", "La puissance doit être supérieure à 0."],
      ["Préchauffage", "-5 min", "Le préchauffage vaut 0 ou plus."]
    ])("refuses %s at %s without saving", async (label, value, message) => {
      await renderPrinters()
      const form = await openForm()

      fill(form, { ...required, [label]: value })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(await form.findByText(message)).toBeTruthy()
      expect(save).not.toHaveBeenCalled()
    })
  })
})
