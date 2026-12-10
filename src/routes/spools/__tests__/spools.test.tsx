import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { fakeSpoolRows, resetSpoolsFake } from "@/data/spool.repository.fake"
import { CurrencyProvider } from "@/routes/-components/currency"
import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import {
  addSpool,
  archiveSpool,
  listArchivedSpools,
  listSpools,
  restoreSpool,
  updateSpool,
  weighSpool,
  type SpoolInput,
  type WeighingInput
} from "@/services/spool.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import {
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"

const spool = (
  id: number,
  material: string,
  brand: string,
  colorName: string,
  color: string,
  purchasePriceCents: number,
  netWeightGrams = 1000
) => ({
  id,
  material,
  brand,
  colorName,
  color,
  netWeightGrams,
  purchasePriceCents,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null
})

const stock = [
  spool(1, "ASA", "Polymaker", "noir", "#1c1e20", 2650),
  spool(2, "ABS", "Artillery", "turquoise", "#26a69a", 1890),
  spool(3, "PETG", "Prusament", "noir galaxie", "#2b2b33", 2999, 100)
]

const save = vi.fn((input: SpoolInput) => run(addSpool(input)))
const weigh = vi.fn((input: WeighingInput) => run(weighSpool(input)))
const update = vi.fn((id: number, input: SpoolInput) =>
  runResult(updateSpool(id, input))
)
const archive = vi.fn((id: number) =>
  run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-02T10:00:00Z"))
      yield* archiveSpool(id)
    }).pipe(Effect.provide(TestClock.layer()))
  )
)
const restore = vi.fn((id: number) => run(restoreSpool(id)))

async function renderSpools(currency = "EUR") {
  const spools = await run(listSpools)
  const archived = await run(listArchivedSpools)
  return renderScreen(
    <CurrencyProvider currency={currency}>
      <SpoolsScreen
        spools={spools}
        archived={archived}
        addSpool={save}
        weighSpool={weigh}
        updateSpool={update}
        archiveSpool={archive}
        restoreSpool={restore}
      />
    </CurrencyProvider>
  )
}

const card = (name: string) => {
  const article = screen.getByText(name).closest("article")
  if (!article) throw new Error(`Missing card ${name}`)
  return within(article)
}

async function openNewSpool() {
  fireEvent.click(screen.getByRole("button", { name: "Ajouter une bobine" }))
  expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
  return within(screen.getByRole("dialog"))
}

async function openWeighing(name: string) {
  fireEvent.click(card(name).getByRole("button", { name: "Peser" }))
  expect(await screen.findByText("Peser une bobine")).toBeTruthy()
  return within(screen.getByRole("dialog"))
}

function fill(
  dialog: ReturnType<typeof within>,
  values: Record<string, string>
) {
  for (const [label, value] of Object.entries(values))
    fireEvent.change(dialog.getByLabelText(label), { target: { value } })
}

beforeEach(() => {
  resetSpoolsFake(stock)
  save.mockClear()
  weigh.mockClear()
  update.mockClear()
  archive.mockClear()
  restore.mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

describe("SpoolsScreen", () => {
  it("shows each spool with its remaining weight and price per kg", async () => {
    await renderSpools()

    expect(screen.getByRole("heading", { name: "Bobines" })).toBeTruthy()
    const abs = card("ABS Artillery turquoise")
    expect(abs.getByText("1 000 g restants")).toBeTruthy()
    expect(abs.getByText("sur 1 000 g")).toBeTruthy()
    expect(abs.getByText("18,90 € le kg, alerte sous 150 g")).toBeTruthy()
    expect(screen.getAllByRole("button", { name: "Peser" })).toHaveLength(3)
  })

  it("shows the prices in the currency of the settings", async () => {
    await renderSpools("CHF")

    expect(
      card("ABS Artillery turquoise").getByText(
        "18,90 CHF le kg, alerte sous 150 g"
      )
    ).toBeTruthy()
  })

  it("gives the example of an invalid price in the currency of the settings", async () => {
    await renderSpools("CHF")

    const dialog = await openNewSpool()
    fill(dialog, { Matériau: "PETG", Marque: "Prusament", "Prix d’achat": "x" })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    expect(
      await dialog.findByText("Montant invalide, par exemple 29,99 CHF.")
    ).toBeTruthy()
  })

  it("lists the spools by name", async () => {
    await renderSpools()

    expect(
      screen.getAllByRole("article").map((article) => article.textContent)
    ).toEqual([
      expect.stringContaining("ABS Artillery turquoise"),
      expect.stringContaining("ASA Polymaker noir"),
      expect.stringContaining("PETG Prusament noir galaxie")
    ])
  })

  it("flags a spool under its alert threshold to buy again", async () => {
    await renderSpools()

    expect(
      card("PETG Prusament noir galaxie").getByText("à racheter")
    ).toBeTruthy()
    expect(card("ABS Artillery turquoise").queryByText("à racheter")).toBeNull()
  })

  it("shows the tint of each spool on its card", async () => {
    await renderSpools()

    const tint = screen
      .getByText("ABS Artillery turquoise")
      .closest("article")
      ?.querySelector("circle")
    expect(tint?.getAttribute("fill")).toBe("#26a69a")
  })

  it("opens the new spool form: material, brand, weight, price, threshold, then the color", async () => {
    await renderSpools()

    const dialog = await openNewSpool()
    expect(dialog.getAllByRole("textbox").map((input) => input.id)).toEqual([
      "f-mat",
      "f-brand",
      "f-net",
      "f-price",
      "f-th"
    ])
    expect(
      (dialog.getByLabelText("Matériau") as HTMLInputElement).placeholder
    ).toBe("PETG")
    expect(
      (dialog.getByLabelText("Poids de filament") as HTMLInputElement).value
    ).toBe("1 000 g")
    expect(
      (dialog.getByLabelText("Seuil d’alerte") as HTMLInputElement).value
    ).toBe("150 g")
    for (const gone of [/Emplacement/, /Diamètre/, /Fournisseur/, /Date d/]) {
      expect(dialog.queryByLabelText(gone)).toBeNull()
    }
    expect(dialog.getByText("Choisie : Orange")).toBeTruthy()
    expect(dialog.queryByLabelText("Nom de la couleur")).toBeNull()
    fireEvent.click(dialog.getByRole("button", { name: "Bleu" }))
    expect(dialog.getByText("Choisie : Bleu")).toBeTruthy()
  })

  it("names the spool after a palette color, then confirms", async () => {
    resetSpoolsFake()
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, {
      Matériau: "PETG",
      Marque: "Prusament",
      "Prix d’achat": "29,99 €"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Bleu" }))
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Bobine ajoutée.")
    )
    expect(save).toHaveBeenCalledWith({
      material: "PETG",
      brand: "Prusament",
      colorName: "bleu",
      color: "#1e66d0",
      netWeightGrams: 1000,
      purchasePriceCents: 2999,
      alertThresholdGrams: 150
    })
    expect(fakeSpoolRows()).toHaveLength(1)
  })

  it("saves a spool without weight at 1 000 g, priced per kg from it", async () => {
    resetSpoolsFake()
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, {
      Matériau: "PETG",
      Marque: "Prusament",
      "Poids de filament": "",
      "Prix d’achat": "29,99"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(save.mock.calls[0]?.[0]).not.toHaveProperty("netWeightGrams")
    cleanup()
    await renderSpools()
    const petg = card("PETG Prusament orange")
    expect(petg.getByText("sur 1 000 g")).toBeTruthy()
    expect(petg.getByText("29,99 € le kg, alerte sous 150 g")).toBeTruthy()
  })

  it("saves a color out of the palette with its typed name", async () => {
    resetSpoolsFake()
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, {
      Matériau: "PLA",
      Marque: "Sunlu",
      "Prix d’achat": "16,99"
    })
    fireEvent.change(dialog.getByLabelText("Choisir une autre couleur"), {
      target: { value: "#7b4fd6" }
    })
    expect(dialog.queryByText(/Choisie :/)).toBeNull()
    const colorName = dialog.getByLabelText(
      "Nom de la couleur"
    ) as HTMLInputElement
    expect(colorName.placeholder).toBe("noir galaxie")
    fireEvent.change(colorName, { target: { value: "violet aubergine" } })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        colorName: "violet aubergine",
        color: "#7b4fd6"
      })
    )
    cleanup()
    await renderSpools()
    expect(screen.getByText("PLA Sunlu violet aubergine")).toBeTruthy()
  })

  it("refuses a color out of the palette without a name", async () => {
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, { Matériau: "PLA", Marque: "Sunlu", "Prix d’achat": "16,99" })
    fireEvent.change(dialog.getByLabelText("Choisir une autre couleur"), {
      target: { value: "#7b4fd6" }
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    expect(
      await dialog.findByText("Le nom de la couleur est obligatoire.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a name of more than 80 characters in all", async () => {
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, {
      Matériau: "PETG",
      Marque: "x".repeat(80),
      "Prix d’achat": "29,99"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    expect(
      await dialog.findByText(
        "Matériau, marque et couleur : 80 caractères au plus en tout."
      )
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a price or a threshold of 0", async () => {
    await renderSpools()

    const dialog = await openNewSpool()
    fill(dialog, {
      Matériau: "PETG",
      Marque: "Prusament",
      "Prix d’achat": "0",
      "Seuil d’alerte": "0 g"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    expect(
      await dialog.findByText("Le prix d’achat doit être supérieur à 0.")
    ).toBeTruthy()
    expect(
      dialog.getByText("Le seuil d’alerte doit être supérieur à 0.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeTruthy()
  })

  it("saves the edited spool, then shows its price per kg recalculated", async () => {
    await renderSpools()

    fireEvent.click(
      card("ABS Artillery turquoise").getByRole("button", { name: "Modifier" })
    )
    expect(
      await screen.findByText("Modifier : ABS Artillery turquoise")
    ).toBeTruthy()
    expect(screen.getByText("Choisie : Turquoise")).toBeTruthy()
    expect((screen.getByLabelText("Matériau") as HTMLInputElement).value).toBe(
      "ABS"
    )
    expect((screen.getByLabelText("Marque") as HTMLInputElement).value).toBe(
      "Artillery"
    )
    expect(
      (screen.getByLabelText("Prix d’achat") as HTMLInputElement).value
    ).toBe("18,90 €")
    fireEvent.change(screen.getByLabelText("Prix d’achat"), {
      target: { value: "24,50 €" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Bobine modifiée.")
    )
    expect(update).toHaveBeenCalledWith(2, {
      material: "ABS",
      brand: "Artillery",
      colorName: "turquoise",
      color: "#26a69a",
      netWeightGrams: 1000,
      purchasePriceCents: 2450,
      alertThresholdGrams: 150
    })
    expect(save).not.toHaveBeenCalled()
    cleanup()
    await renderSpools()
    expect(
      card("ABS Artillery turquoise").getByText(
        "24,50 € le kg, alerte sous 150 g"
      )
    ).toBeTruthy()
  })

  it("refuses to save a spool archived meanwhile, and says why", async () => {
    vi.spyOn(toast, "error").mockClear()
    await renderSpools()
    await archive(2)

    fireEvent.click(
      card("ABS Artillery turquoise").getByRole("button", { name: "Modifier" })
    )
    expect(
      await screen.findByText("Modifier : ABS Artillery turquoise")
    ).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Cette bobine est archivée : choisissez une bobine en service."
      )
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeTruthy()
  })

  it("keeps an empty spool in the stock while it is not archived", async () => {
    resetSpoolsFake(stock, [
      {
        id: 1,
        spoolId: 2,
        weighedGrams: 210,
        emptySpoolGrams: 210,
        weighedAt: new Date("2026-12-01T10:00:00Z")
      }
    ])
    await renderSpools()

    expect(
      card("ABS Artillery turquoise").getByText("0 g restants")
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Archives (0)" })).toBeTruthy()
  })

  it("archives a spool: it leaves the stock and shows in the archives", async () => {
    await renderSpools()

    fireEvent.click(
      card("ABS Artillery turquoise").getByRole("button", { name: "Archiver" })
    )
    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "ABS Artillery turquoise archivée : elle reste dans Archives, et peut revenir."
      )
    )
    expect(archive).toHaveBeenCalledWith(2)

    cleanup()
    await renderSpools()
    expect(screen.getAllByRole("article")).toHaveLength(2)
    expect(screen.queryByText("ABS Artillery turquoise")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("ABS Artillery turquoise")).toBeTruthy()
    expect(screen.getByText("archivée le 2 déc.")).toBeTruthy()
  })

  it("says an archived spool was empty", async () => {
    resetSpoolsFake(stock, [
      {
        id: 1,
        spoolId: 2,
        weighedGrams: 210,
        emptySpoolGrams: 210,
        weighedAt: new Date("2026-12-01T10:00:00Z")
      }
    ])
    await archive(2)
    await renderSpools()

    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    expect(screen.getByText("vide, archivée le 2 déc.")).toBeTruthy()
  })

  it("restores an archived spool to the stock, then confirms", async () => {
    await archive(2)
    await renderSpools()

    expect(screen.getAllByRole("article")).toHaveLength(2)
    fireEvent.click(screen.getByRole("button", { name: "Archives (1)" }))
    fireEvent.click(screen.getByRole("button", { name: "Restaurer" }))
    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "ABS Artillery turquoise restaurée."
      )
    )
    expect(restore).toHaveBeenCalledWith(2)

    cleanup()
    await renderSpools()
    expect(
      card("ABS Artillery turquoise").getByText("1 000 g restants")
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Archives (0)" })).toBeTruthy()
  })

  it("says when archiving fails", async () => {
    vi.spyOn(toast, "error").mockClear()
    archive.mockRejectedValueOnce(new Error("down"))
    await renderSpools()

    fireEvent.click(
      card("ABS Artillery turquoise").getByRole("button", { name: "Archiver" })
    )
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Une erreur inattendue est survenue."
      )
    )
  })

  it("keeps the color name of a spool out of the palette", async () => {
    await renderSpools()

    fireEvent.click(
      card("ASA Polymaker noir").getByRole("button", { name: "Modifier" })
    )
    expect(
      await screen.findByText("Modifier : ASA Polymaker noir")
    ).toBeTruthy()
    expect(
      (screen.getByLabelText("Nom de la couleur") as HTMLInputElement).value
    ).toBe("noir")
  })

  it("asks the empty spool weight at the first weighing", async () => {
    await renderSpools()

    const dialog = await openWeighing("ABS Artillery turquoise")
    expect(dialog.getByLabelText("Poids pesé (bobine comprise)")).toBeTruthy()
    const empty = dialog.getByLabelText(
      "Poids de la bobine vide"
    ) as HTMLInputElement
    expect(empty.value).toBe("")
    expect(empty.placeholder).toBe("210 g")
    expect(empty.readOnly).toBe(false)
  })

  it("refuses a weighing without the empty spool weight", async () => {
    await renderSpools()

    const dialog = await openWeighing("ABS Artillery turquoise")
    fill(dialog, { "Poids pesé (bobine comprise)": "620 g" })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    expect(
      await dialog.findByText("Poids obligatoire, par exemple 210 g.")
    ).toBeTruthy()
    expect(weigh).not.toHaveBeenCalled()
  })

  it("leaves 410 g after weighing 620 g with an empty spool of 210 g", async () => {
    await renderSpools()

    const dialog = await openWeighing("ABS Artillery turquoise")
    fill(dialog, {
      "Poids pesé (bobine comprise)": "620 g",
      "Poids de la bobine vide": "210 g"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Stock recalé : poids pesé moins poids à vide."
      )
    )
    expect(weigh).toHaveBeenCalledWith({
      spoolId: 2,
      weighedGrams: 620,
      emptySpoolGrams: 210
    })
    cleanup()
    await renderSpools()
    expect(
      card("ABS Artillery turquoise").getByText("410 g restants")
    ).toBeTruthy()
  })

  it("prefills the empty spool weight with the last one kept, editable, and keeps the new one", async () => {
    resetSpoolsFake(stock, [
      {
        id: 1,
        spoolId: 2,
        weighedGrams: 800,
        emptySpoolGrams: 210,
        weighedAt: new Date("2026-12-01T10:00:00Z")
      }
    ])
    await renderSpools()

    let dialog = await openWeighing("ABS Artillery turquoise")
    const empty = dialog.getByLabelText(
      "Poids de la bobine vide"
    ) as HTMLInputElement
    expect(empty.value).toBe("210 g")
    fill(dialog, {
      "Poids pesé (bobine comprise)": "600 g",
      "Poids de la bobine vide": "190 g"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(weigh).toHaveBeenCalledWith({
      spoolId: 2,
      weighedGrams: 600,
      emptySpoolGrams: 190
    })

    cleanup()
    await renderSpools()
    dialog = await openWeighing("ABS Artillery turquoise")
    expect(
      (dialog.getByLabelText("Poids de la bobine vide") as HTMLInputElement)
        .value
    ).toBe("190 g")
  })

  it("flags a spool under its alert threshold after weighing", async () => {
    await renderSpools()

    const dialog = await openWeighing("ABS Artillery turquoise")
    fill(dialog, {
      "Poids pesé (bobine comprise)": "300 g",
      "Poids de la bobine vide": "210 g"
    })
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }))
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled())

    cleanup()
    await renderSpools()
    const abs = card("ABS Artillery turquoise")
    expect(abs.getByText("90 g restants")).toBeTruthy()
    expect(abs.getByText("à racheter")).toBeTruthy()
  })

  it("shows the empty state", async () => {
    resetSpoolsFake()
    await renderSpools()

    expect(screen.getByText(/Aucune bobine\./)).toBeTruthy()
  })
})
