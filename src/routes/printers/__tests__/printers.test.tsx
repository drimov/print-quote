import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  fakePrinterRows,
  fakeWearPartRows,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import { CurrencyProvider } from "@/routes/-components/currency"
import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import {
  addPrinter,
  addWearPart,
  archivePrinter,
  deleteWearPart,
  listArchivedPrinters,
  listPrinters,
  replaceWearPart,
  restorePrinter,
  updatePrinter,
  updateWearPart,
  type NewPrinterInput,
  type PrinterInput,
  type PrinterUpdate,
  type ReplacementInput,
  type WearPartInput,
  type WearPartUpdate
} from "@/services/printers.service"
import { usualWearParts } from "@/services/printers.validator"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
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

const hours = (count: number) => count * 60
const part = (name: string, euros: number, life: number, used: number) => ({
  name,
  priceCents: euros * 100,
  lifetimeMinutes: hours(life),
  usedMinutes: hours(used)
})
// The wear parts of the prototype's Voron: 0,09 € of wear per hour.
const voronParts = [
  part("Buse", 12, 480, 455),
  part("Plateau PEI", 45, 1500, 620),
  part("Courroies", 30, 3000, 1840),
  part("Ventilateurs", 25, 2000, 1210),
  part("Hotend", 60, 4000, 2390)
].map((wearPart) => ({ printerId: 1, ...wearPart }))

const save = vi.fn((input: NewPrinterInput) => run(addPrinter(input)))
const addPart = vi.fn((input: WearPartInput) => run(addWearPart(input)))
const updatePart = vi.fn((input: WearPartUpdate) => run(updateWearPart(input)))
const removePart = vi.fn((input: { id: number }) => run(deleteWearPart(input)))
const replacePart = vi.fn((input: ReplacementInput) =>
  run(replaceWearPart(input))
)
const edit = vi.fn((input: PrinterUpdate) => run(updatePrinter(input)))
const archive = vi.fn((input: { id: number }) => run(archivePrinter(input)))
const restore = vi.fn((input: { id: number }) => run(restorePrinter(input)))

// The screen as the app shows it, under the currency of the settings.
async function renderPrinters(currency = "EUR") {
  const printers = await run(listPrinters)
  const archived = await run(listArchivedPrinters)
  return renderScreen(
    <CurrencyProvider currency={currency}>
      <PrintersScreen
        printers={printers}
        archived={archived}
        addPrinter={save}
        updatePrinter={edit}
        archivePrinter={archive}
        restorePrinter={restore}
        addWearPart={addPart}
        updateWearPart={updatePart}
        deleteWearPart={removePart}
        replaceWearPart={replacePart}
      />
    </CurrencyProvider>
  )
}

// Archives a printer on September 3, 2026.
function archiveOnSeptember3(id: number) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-09-03T08:00:00Z"))
      yield* archivePrinter({ id })
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

// What the screen shows once the router has loaded the printers again.
async function reload() {
  cleanup()
  await renderPrinters()
}

const card = (model: string) =>
  within(
    screen
      .getByRole("heading", { name: model })
      .closest("article") as HTMLElement
  )

async function openForm() {
  fireEvent.click(
    screen.getByRole("button", { name: "Ajouter une imprimante" })
  )
  const dialog = await screen.findByRole("dialog")
  expect(within(dialog).getByText("Nouvelle imprimante")).toBeTruthy()
  return within(dialog)
}

async function openPartForm(button: string, title: string) {
  fireEvent.click(card("Voron 2.4 350").getByRole("button", { name: button }))
  const dialog = await screen.findByRole("dialog")
  expect(within(dialog).getByText(title)).toBeTruthy()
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
  resetPrintersFake([voron], voronParts)
  for (const mock of [
    save,
    addPart,
    updatePart,
    removePart,
    replacePart,
    edit,
    archive,
    restore
  ])
    mock.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
})
afterEach(cleanup)

describe("PrintersScreen", () => {
  it("shows each printer with its values, wear parts and hourly cost", async () => {
    await renderPrinters()

    expect(screen.getByRole("heading", { name: "Imprimantes" })).toBeTruthy()
    const voronCard = card("Voron 2.4 350")
    const values = [
      ["Prix d’achat", "1 650,00 €"],
      ["Améliorations", "250,00 €"],
      ["Valeur de revente", "400,00 €"],
      ["Durée de vie", "8 000 h"],
      ["Puissance moyenne", "180 W"],
      ["Préchauffage", "10 min"]
    ]
    for (const [label, value] of values)
      expect((voronCard.getByLabelText(label) as HTMLInputElement).value).toBe(
        value
      )
    const rows = voronCard.getAllByRole("row").slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole("cell")
          .slice(0, 3)
          .map((cell) => cell.textContent)
      )
    ).toEqual([
      ["Buse", "12,00 €", "455 / 480 h"],
      ["Plateau PEI", "45,00 €", "620 / 1 500 h"],
      ["Courroies", "30,00 €", "1 840 / 3 000 h"],
      ["Ventilateurs", "25,00 €", "1 210 / 2 000 h"],
      ["Hotend", "60,00 €", "2 390 / 4 000 h"]
    ])
    expect(
      voronCard.getByRole("button", { name: "Modifier Buse" })
    ).toBeTruthy()
    expect(
      voronCard.getByRole("button", { name: "Supprimer Hotend" })
    ).toBeTruthy()
    expect(voronCard.getByText("0,28 €/h")).toBeTruthy()
    expect(
      voronCard.getByText(/: amortissement 0,19 €\/h \+ usure 0,09 €\/h$/)
    ).toBeTruthy()
  })

  it("gives the examples of invalid amounts in the currency of the settings", async () => {
    await renderPrinters("CHF")

    const form = await openForm()
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      (await form.findAllByText("Montant invalide, par exemple 1 200,00 CHF."))
        .length
    ).toBeGreaterThan(0)
    expect(form.queryByText(/€/)).toBeNull()
  })

  it("gives the example of an invalid wear part price in the currency of the settings", async () => {
    await renderPrinters("CHF")
    const partForm = await openPartForm(
      "Ajouter une pièce d’usure",
      "Nouvelle pièce d’usure"
    )

    fill(partForm, { Pièce: "Buse", Prix: "abc", "Durée de vie": "480 h" })
    fireEvent.click(partForm.getByRole("button", { name: "Enregistrer" }))

    expect(
      await partForm.findByText("Montant invalide, par exemple 25,00 CHF.")
    ).toBeTruthy()
    expect(partForm.queryByText(/€/)).toBeNull()
  })

  it("gives the example of an invalid usual wear part price in the currency of the settings", async () => {
    resetPrintersFake()
    await renderPrinters("CHF")
    const form = await openForm()

    fill(form, { ...required, "Prix : Buse": "abc" })
    fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

    expect(
      (await form.findAllByText("Montant invalide, par exemple 25,00 CHF."))
        .length
    ).toBeGreaterThan(0)
  })

  it("warns about a part close to its end of life and one to change, only them", async () => {
    resetPrintersFake(
      [
        voron,
        { ...voron, model: "Prusa MK4S" },
        { ...voron, model: "Bambu X1C" }
      ],
      [
        ...voronParts,
        { printerId: 2, ...part("Buse", 15, 500, 520) },
        ...voronParts
          .slice(1)
          .map((wearPart) => ({ ...wearPart, printerId: 3 }))
      ]
    )
    await renderPrinters()

    expect(card("Bambu X1C").getByText("620 / 1 500 h")).toBeTruthy()
    expect(card("Bambu X1C").queryAllByRole("status")).toEqual([])

    const voronAlerts = card("Voron 2.4 350").getAllByRole("status")
    expect(voronAlerts.map((alert) => alert.textContent)).toEqual([
      "Buse à changer dans environ 25 h (455 h sur 480 h)."
    ])
    expect(
      card("Prusa MK4S")
        .getAllByRole("status")
        .map((alert) => alert.textContent)
    ).toEqual(["Buse à changer : 520 h sur 500 h, durée de vie dépassée."])
  })

  it("shows the amounts in the currency of the settings", async () => {
    await renderPrinters("CHF")

    const voronCard = card("Voron 2.4 350")
    expect(
      (voronCard.getByLabelText("Prix d’achat") as HTMLInputElement).value
    ).toBe("1 650,00 CHF")
    expect(voronCard.getAllByRole("cell")[1]?.textContent).toBe("12,00 CHF")
    expect(voronCard.getByText("0,28 CHF/h")).toBeTruthy()
    expect(
      voronCard.getByText(/: amortissement 0,19 CHF\/h \+ usure 0,09 CHF\/h$/)
    ).toBeTruthy()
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

  describe("archives", () => {
    it("archives a printer, then confirms: it leaves the list", async () => {
      await renderPrinters()

      fireEvent.click(
        card("Voron 2.4 350").getByRole("button", { name: "Archiver" })
      )

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Voron 2.4 350 archivée : elle n’est plus proposée pour un nouveau devis."
        )
      )
      expect(archive).toHaveBeenCalledWith({ id: 1 })
      await reload()
      expect(
        screen.queryByRole("heading", { name: "Voron 2.4 350" })
      ).toBeNull()
      expect(screen.getByRole("button", { name: "Archives (1)" })).toBeTruthy()
    })

    it("lists the archived printers, with their archiving day, out of the list", async () => {
      resetPrintersFake([voron, { ...voron, model: "Prusa MK4S" }], voronParts)
      await archiveOnSeptember3(1)
      await renderPrinters()

      expect(
        screen.queryByRole("heading", { name: "Voron 2.4 350" })
      ).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
      const archives = within(
        screen
          .getByRole("heading", { name: "Archives" })
          .closest("section") as HTMLElement
      )
      expect(archives.getByText("Voron 2.4 350")).toBeTruthy()
      expect(archives.getByText("archivée le 3 sept.")).toBeTruthy()
    })

    it("restores an archived printer, then confirms: it comes back to the list", async () => {
      await archiveOnSeptember3(1)
      await renderPrinters()

      fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
      fireEvent.click(screen.getByRole("button", { name: "Restaurer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Voron 2.4 350 restaurée.")
      )
      expect(restore).toHaveBeenCalledWith({ id: 1 })
      await reload()
      expect(card("Voron 2.4 350").getByText("0,28 €/h")).toBeTruthy()
      expect(screen.getByRole("button", { name: "Archives (0)" })).toBeTruthy()
    })

    it("shows the generic message when a printer cannot be archived", async () => {
      archive.mockRejectedValueOnce(new Error("database down"))
      await renderPrinters()

      fireEvent.click(
        card("Voron 2.4 350").getByRole("button", { name: "Archiver" })
      )

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Une erreur inattendue est survenue."
        )
      )
      expect(toast.success).not.toHaveBeenCalled()
    })
  })

  describe("edit printer form", () => {
    async function openEditForm() {
      fireEvent.click(
        card("Voron 2.4 350").getByRole("button", { name: "Modifier" })
      )
      const dialog = await screen.findByRole("dialog")
      expect(within(dialog).getByText("Modifier : Voron 2.4 350")).toBeTruthy()
      return within(dialog)
    }

    it("edits the purchase price, filled with its values: the hourly depreciation is computed again", async () => {
      await renderPrinters()
      const form = await openEditForm()

      const filled = [
        "Modèle",
        "Prix d’achat",
        "Durée de vie",
        "Puissance moyenne",
        "Améliorations",
        "Valeur de revente",
        "Préchauffage"
      ].map((label) => (form.getByLabelText(label) as HTMLInputElement).value)
      expect(filled).toEqual([
        "Voron 2.4 350",
        "1 650,00 €",
        "8 000 h",
        "180 W",
        "250,00 €",
        "400,00 €",
        "10 min"
      ])
      expect(form.queryByText("Pièces d’usure habituelles")).toBeNull()
      fill(form, { "Prix d’achat": "2 050" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Imprimante modifiée.")
      )
      expect(edit).toHaveBeenCalledWith({
        id: 1,
        ...voron,
        purchasePriceCents: 205000
      })
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      await reload()
      const voronCard = card("Voron 2.4 350")
      expect(
        (voronCard.getByLabelText("Prix d’achat") as HTMLInputElement).value
      ).toBe("2 050,00 €")
      expect(voronCard.getByText(/: amortissement 0,24 €\/h \+/)).toBeTruthy()
    })

    it("shows and reads the amounts in the currency of the settings", async () => {
      await renderPrinters("CHF")
      const form = await openEditForm()

      expect(
        (form.getByLabelText("Prix d’achat") as HTMLInputElement).value
      ).toBe("1 650,00 CHF")
      fill(form, { "Prix d’achat": "2 050,00 CHF" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(edit).toHaveBeenCalledWith({
          id: 1,
          ...voron,
          purchasePriceCents: 205000
        })
      )
    })

    it("refuses an empty model without saving", async () => {
      await renderPrinters()
      const form = await openEditForm()

      fill(form, { Modèle: "" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(
        await form.findByText(
          "Le modèle est obligatoire, 80 caractères au plus."
        )
      ).toBeTruthy()
      expect(edit).not.toHaveBeenCalled()
    })

    it("saves once the refused field is corrected, its message gone", async () => {
      await renderPrinters()
      const form = await openEditForm()
      const message = "Le modèle est obligatoire, 80 caractères au plus."
      fill(form, { Modèle: "" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))
      expect(await form.findByText(message)).toBeTruthy()

      fill(form, { Modèle: "Voron 2.4 350 R2" })
      await vi.waitFor(() => expect(form.queryByText(message)).toBeNull())
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(edit).toHaveBeenCalledWith(
          expect.objectContaining({ id: 1, model: "Voron 2.4 350 R2" })
        )
      )
    })
  })

  describe("new printer form", () => {
    it("adds a printer with the usual wear parts, then confirms", async () => {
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
      expect(save).toHaveBeenCalledWith({ ...voron, wearParts: usualWearParts })
      expect(fakePrinterRows()).toEqual([{ id: 1, ...voron, archivedAt: null }])
      expect(fakeWearPartRows()).toHaveLength(usualWearParts.length)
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
          preheatMinutes: 0,
          wearParts: usualWearParts
        })
      )
    })

    it("proposes the usual wear parts with an indicative price and lifetime, editable", async () => {
      resetPrintersFake()
      await renderPrinters()
      const form = await openForm()

      expect(form.getByText("Pièces d’usure habituelles")).toBeTruthy()
      expect(
        (form.getByLabelText("Prix : Buse") as HTMLInputElement).value
      ).toBe("15,00 €")
      expect(
        (form.getByLabelText("Durée de vie : Buse") as HTMLInputElement).value
      ).toBe("500 h")
      fill(form, {
        ...required,
        "Prix : Buse": "18",
        "Durée de vie : Buse": "600 h"
      })
      fireEvent.click(form.getByRole("button", { name: "Retirer Hotend" }))
      expect(form.queryByLabelText("Prix : Hotend")).toBeNull()
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() => expect(save).toHaveBeenCalled())
      expect(save.mock.calls[0]?.[0].wearParts).toEqual([
        part("Buse", 18, 600, 0),
        part("Plateau PEI", 45, 1500, 0),
        part("Courroies", 30, 3000, 0),
        part("Ventilateurs", 25, 2000, 0)
      ])
    })

    it.each([
      ["Prix : Buse", "-5", "Le prix vaut 0 ou plus."],
      [
        "Durée de vie : Courroies",
        "0 h",
        "La durée de vie doit être supérieure à 0."
      ]
    ])("refuses %s at %s without saving", async (label, value, message) => {
      await renderPrinters()
      const form = await openForm()

      fill(form, { ...required, [label]: value })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(await form.findByText(message)).toBeTruthy()
      expect(save).not.toHaveBeenCalled()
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

  describe("wear part form", () => {
    it("adds a part with 444 h done out of 480 h, then shows its usage and an end-of-life alert", async () => {
      resetPrintersFake([voron])
      await renderPrinters()
      const form = await openPartForm(
        "Ajouter une pièce d’usure",
        "Nouvelle pièce d’usure"
      )

      fill(form, {
        Pièce: "Buse",
        Prix: "12",
        "Durée de vie": "480 h",
        "Heures déjà faites": "444 h"
      })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Pièce d’usure ajoutée.")
      )
      expect(addPart).toHaveBeenCalledWith({
        printerId: 1,
        ...part("Buse", 12, 480, 444)
      })
      await reload()
      const voronCard = card("Voron 2.4 350")
      expect(voronCard.getByText("444 / 480 h")).toBeTruthy()
      expect(voronCard.getByRole("status").textContent).toBe(
        "Buse à changer dans environ 36 h (444 h sur 480 h)."
      )
    })

    it("counts empty hours done as a new part", async () => {
      await renderPrinters()
      const form = await openPartForm(
        "Ajouter une pièce d’usure",
        "Nouvelle pièce d’usure"
      )

      fill(form, { Pièce: "Buse", Prix: "0", "Durée de vie": "480 h" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(addPart).toHaveBeenCalledWith({
          printerId: 1,
          ...part("Buse", 0, 480, 0)
        })
      )
    })

    it.each([
      [
        "Pièce",
        "N".repeat(81),
        "Le nom est obligatoire, 80 caractères au plus."
      ],
      ["Prix", "-1", "Le prix vaut 0 ou plus."],
      ["Durée de vie", "0 h", "La durée de vie doit être supérieure à 0."]
    ])("refuses %s at %s without saving", async (label, value, message) => {
      await renderPrinters()
      const form = await openPartForm(
        "Ajouter une pièce d’usure",
        "Nouvelle pièce d’usure"
      )

      fill(form, {
        Pièce: "Buse",
        Prix: "12",
        "Durée de vie": "480 h",
        [label]: value
      })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(await form.findByText(message)).toBeTruthy()
      expect(addPart).not.toHaveBeenCalled()
    })

    it("edits a part, filled with its values", async () => {
      await renderPrinters()
      const form = await openPartForm("Modifier Buse", "Modifier : Buse")

      const filled = [
        "Pièce",
        "Prix",
        "Durée de vie",
        "Heures déjà faites"
      ].map((label) => (form.getByLabelText(label) as HTMLInputElement).value)
      expect(filled).toEqual(["Buse", "12,00 €", "480 h", "455 h"])
      fill(form, { "Heures déjà faites": "0 h" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Pièce d’usure modifiée.")
      )
      expect(updatePart).toHaveBeenCalledWith({
        id: 1,
        ...part("Buse", 12, 480, 0)
      })
    })
  })

  it("deletes a part: it leaves the table and the hourly wear is computed again", async () => {
    await renderPrinters()

    fireEvent.click(
      card("Voron 2.4 350").getByRole("button", { name: "Supprimer Buse" })
    )

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Buse supprimée de la liste des pièces d’usure."
      )
    )
    expect(removePart).toHaveBeenCalledWith({ id: 1 })
    await reload()
    const voronCard = card("Voron 2.4 350")
    expect(
      voronCard.queryByRole("button", { name: "Supprimer Buse" })
    ).toBeNull()
    expect(voronCard.getByText("0,26 €/h")).toBeTruthy()
    expect(
      voronCard.getByText(/: amortissement 0,19 €\/h \+ usure 0,07 €\/h$/)
    ).toBeTruthy()
  })

  it("shows the generic message when a part cannot be deleted", async () => {
    removePart.mockRejectedValueOnce(
      new Error("Une erreur inattendue est survenue.")
    )
    await renderPrinters()

    fireEvent.click(
      card("Voron 2.4 350").getByRole("button", { name: "Supprimer Buse" })
    )

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Une erreur inattendue est survenue."
      )
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  describe("replacement form", () => {
    const note =
      "Le compteur de la pièce repart de 0 h. Sa durée de vie réelle est recalculée avec les heures imprimées depuis le remplacement précédent."

    afterEach(() => vi.useRealTimers())

    it("notes a replacement, filled with today in Europe/Paris and the part's price, then confirms: the counter restarts from 0 h", async () => {
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date("2026-12-09T23:30:00Z"))
      await renderPrinters()
      const form = await openPartForm(
        "Noter le remplacement de Buse",
        "Remplacement : Buse"
      )

      expect(form.getByText(note)).toBeTruthy()
      expect((form.getByLabelText("Date") as HTMLInputElement).value).toBe(
        "2026-12-10"
      )
      expect((form.getByLabelText("Prix payé") as HTMLInputElement).value).toBe(
        "12,00 €"
      )
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Remplacement noté : compteur remis à 0 h."
        )
      )
      expect(replacePart).toHaveBeenCalledWith({
        wearPartId: 1,
        replacedOn: "2026-12-10",
        priceCents: 1200
      })
      await reload()
      const voronCard = card("Voron 2.4 350")
      expect(voronCard.getByText("0 / 480 h")).toBeTruthy()
      expect(voronCard.queryByRole("status")).toBeNull()
    })

    it("sends the day and the price typed", async () => {
      await renderPrinters()
      const form = await openPartForm(
        "Noter le remplacement de Plateau PEI",
        "Remplacement : Plateau PEI"
      )

      fill(form, { Date: "2026-12-01", "Prix payé": "39,90" })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(replacePart).toHaveBeenCalledWith({
          wearPartId: 2,
          replacedOn: "2026-12-01",
          priceCents: 3990
        })
      )
    })

    it.each([
      ["Date", "", "Date invalide."],
      ["Prix payé", "-1", "Le prix vaut 0 ou plus."],
      ["Prix payé", "douze", "Montant invalide, par exemple 25,00 €."]
    ])("refuses %s at %s without saving", async (label, value, message) => {
      await renderPrinters()
      const form = await openPartForm(
        "Noter le remplacement de Buse",
        "Remplacement : Buse"
      )

      fill(form, { [label]: value })
      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      expect(await form.findByText(message)).toBeTruthy()
      expect(replacePart).not.toHaveBeenCalled()
    })

    it("shows the generic message when a replacement cannot be saved", async () => {
      replacePart.mockRejectedValueOnce(
        new Error("Une erreur inattendue est survenue.")
      )
      await renderPrinters()
      const form = await openPartForm(
        "Noter le remplacement de Buse",
        "Remplacement : Buse"
      )

      fireEvent.click(form.getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Une erreur inattendue est survenue."
        )
      )
      expect(toast.success).not.toHaveBeenCalled()
    })
  })

  it("shows the real average lifetime of a part after several replacements", async () => {
    resetPrintersFake(
      [voron],
      [{ printerId: 1, ...part("Buse", 12, 480, 320) }, ...voronParts.slice(1)],
      [hours(500), hours(300), hours(400)].map((usedMinutes) => ({
        wearPartId: 1,
        replacedOn: "2026-12-09",
        priceCents: 1200,
        usedMinutes
      }))
    )
    await renderPrinters()

    const voronCard = card("Voron 2.4 350")
    expect(voronCard.getByText("320 / 350 h")).toBeTruthy()
    expect(voronCard.getByRole("status").textContent).toBe(
      "Buse à changer dans environ 30 h (320 h sur 350 h)."
    )
    expect(
      voronCard.getByText(/: amortissement 0,19 €\/h \+ usure 0,10 €\/h$/)
    ).toBeTruthy()
  })
})
