import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  fakeSlicedFileRows,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import type { Spool } from "@/data/spool.repository"
import { fakeSpoolRows, resetSpoolsFake } from "@/data/spool.repository.fake"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { newQuoteFixture } from "@/routes/quotes/-components/new-quote.fixtures"
import {
  fileOfSize,
  gcodeFile,
  sampleGcode,
  sampleThumbnail
} from "@/services/__tests__/gcode-fixtures"
import {
  addSpoolFromSlicedFile,
  importSlicedFile
} from "@/services/sliced-file.service"
import {
  decodeGcodeUpload,
  gcodeMaxBytes
} from "@/services/sliced-file.validator"
import type { SpoolInput } from "@/services/spool.service"

vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import { runOnFakes, runResultOnFakes } from "@/services/__tests__/run-on-fakes"

const printer = (model: string) => ({
  model,
  purchasePriceCents: 165000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
})

// A spool of the stock: 1 000 g, no density of its own unless given.
const spoolRow = (
  id: number,
  material: string,
  brand: string,
  colorName: string,
  color: string,
  more: Partial<Spool> = {}
): Spool => ({
  id,
  material,
  brand,
  colorName,
  color,
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null,
  ...more
})

// The spool of the sample G-code's profile: PETG Prusament #F2701D.
const orange = spoolRow(1, "PETG", "Prusament", "orange", "#f2701d")

// The server functions, run on the fakes: the form decoded by its schema, then the service.
const importGcode = vi.fn((form: FormData) =>
  runResultOnFakes(importSlicedFile(decodeGcodeUpload(form)))
)
const createSpool = vi.fn((slicedFileId: number, spool: SpoolInput) =>
  runOnFakes(addSpoolFromSlicedFile(slicedFileId, spool))
)

beforeEach(() => {
  resetPrintersFake([printer("Prusa MK4S"), printer("Voron 2.4 350")])
  resetSlicedFilesFake()
  resetSpoolsFake([orange])
  importGcode.mockClear()
  createSpool.mockClear()
  vi.spyOn(toast, "error").mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

async function renderNewQuote(data = newQuoteFixture) {
  return renderScreen(
    <NewQuoteScreen
      {...data}
      importGcode={importGcode}
      createSpool={createSpool}
    />
  )
}

function chooseFile(file: File) {
  fireEvent.change(screen.getByLabelText("Fichier G-code"), {
    target: { files: [file] }
  })
}

async function readFile(data = newQuoteFixture, file = gcodeFile()) {
  await renderNewQuote(data)
  chooseFile(file)
  await screen.findByText("phone-stand.gcode")
}

function summaryValue(label: string) {
  const row = screen.getByText(label, { selector: "td" }).closest("tr")
  if (!row) throw new Error(`No summary row ${label}`)
  return row.lastElementChild?.textContent
}

describe("NewQuoteScreen", () => {
  it("starts on the drop zone for the OrcaSlicer G-code", async () => {
    await renderNewQuote()

    expect(
      screen.getByRole("heading", { level: 1, name: "Nouveau devis" })
    ).toBeTruthy()
    expect(
      screen.getByText("Déposez le G-code exporté d’OrcaSlicer")
    ).toBeTruthy()
    expect(
      screen.getByRole("button", { name: "Choisir un fichier" })
    ).toBeTruthy()
    const input = screen.getByLabelText("Fichier G-code") as HTMLInputElement
    expect(input.type).toBe("file")
    expect(input.accept).toBe(".gcode")
    expect(screen.queryByLabelText("Objet")).toBeNull()
  })

  it("shows the values read from the G-code, its thumbnail and the printer recognized by its model", async () => {
    await readFile()

    expect(importGcode).toHaveBeenCalledOnce()
    expect(fakeSlicedFileRows()).toHaveLength(1)
    expect(screen.getByText("OrcaSlicer 2.4.2, miniature lue")).toBeTruthy()
    expect(
      screen
        .getByRole("img", { name: "Miniature de phone-stand.gcode" })
        .getAttribute("src")
    ).toBe(sampleThumbnail)
    expect(summaryValue("Filament")).toBe("11,34 g · PETG")
    expect(summaryValue("Temps d’impression")).toBe("2 h 5 min 12 s")
    expect(summaryValue("Imprimante")).toBe("Voron 2.4 350")
    expect(summaryValue("Pièces sur le plateau")).toBe("2")
    expect(summaryValue("Bobine")).toBe("PETG Prusament orange")
    expect(screen.queryByText("Profil de filament")).toBeNull()
    expect(screen.queryByText(/^Poids recalculé/)).toBeNull()
    expect(
      screen.getByText(
        "Bobine et imprimante reconnues d’après le G-code (matériau, marque, couleur ; modèle)."
      )
    ).toBeTruthy()
    expect(screen.queryByLabelText(/^Attention/)).toBeNull()
  })

  it("announces the import with a toast and refreshes the route data", async () => {
    const success = vi.spyOn(toast, "success").mockClear()
    const { router } = await renderNewQuote()
    const invalidate = vi.spyOn(router, "invalidate")
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    expect(success).toHaveBeenCalledWith("G-code importé.")
    expect(invalidate).toHaveBeenCalled()
  })

  it("shows the supports and the print settings read from the G-code", async () => {
    await readFile()

    expect(summaryValue("Supports")).toBe("Oui, arborescents (auto)")
    expect(summaryValue("Réglages d’impression")).toBe(
      "0,20 mm · 25 % · 4 parois"
    )
  })

  it("lets the printer be chosen when its model is unknown", async () => {
    resetPrintersFake([printer("Prusa MK4S"), printer("Bambu Lab P1S")])
    await readFile()

    expect(
      screen.getByText(
        "Modèle du G-code : Voron 2.4 350, non reconnu. Choisissez l’imprimante."
      )
    ).toBeTruthy()
    const select = screen.getByRole("combobox", { name: "Imprimante" })
    fireEvent.click(select)
    const option = await screen.findByRole("option", { name: "Bambu Lab P1S" })
    expect(screen.getByRole("option", { name: "Prusa MK4S" })).toBeTruthy()
    fireEvent.keyDown(option, { key: "Enter" })

    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Imprimante" }).textContent
      ).toContain("Bambu Lab P1S")
    )
  })

  it("lets the printer be chosen when the G-code gives no model", async () => {
    const noModel = sampleGcode.replace(
      "; printer_model = Voron 2.4 350\n",
      "; printer_model = \n"
    )
    await readFile(newQuoteFixture, gcodeFile(noModel))

    expect(
      screen.getByText(
        "Imprimante non indiquée dans le G-code. Choisissez l’imprimante."
      )
    ).toBeTruthy()
    expect(screen.queryByText(/^Modèle du G-code/)).toBeNull()
    expect(screen.getByRole("combobox", { name: "Imprimante" })).toBeTruthy()
  })

  it("refuses a G-code over 50 Mo with a message, without sending it", async () => {
    await renderNewQuote()

    chooseFile(fileOfSize(gcodeMaxBytes + 1))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.GcodeTooLarge)
    )
    expect(importGcode).not.toHaveBeenCalled()
    expect(
      screen.getByText("Déposez le G-code exporté d’OrcaSlicer")
    ).toBeTruthy()
  })

  it("shows why a file could not be read", async () => {
    await renderNewQuote()

    chooseFile(gcodeFile("Shopping list", "notes.txt"))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.UnreadableGcode)
    )
    expect(
      screen.getByText("Déposez le G-code exporté d’OrcaSlicer")
    ).toBeTruthy()
  })

  it("shows the generic message when the import fails unexpectedly", async () => {
    await renderScreen(
      <NewQuoteScreen
        {...newQuoteFixture}
        importGcode={() => Promise.reject(new Error("network"))}
        createSpool={createSpool}
      />
    )

    chooseFile(gcodeFile())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(unexpectedError)
    )
  })

  it("imports a G-code dropped on the drop zone", async () => {
    await renderNewQuote()

    fireEvent.drop(screen.getByText("Déposez le G-code exporté d’OrcaSlicer"), {
      dataTransfer: { files: [gcodeFile()] }
    })

    expect(await screen.findByText("phone-stand.gcode")).toBeTruthy()
  })

  it("warns when the matched spool lacks filament for the quantity", async () => {
    resetSpoolsFake([{ ...orange, netWeightGrams: 5 }])
    await readFile()

    const warning = screen.getByLabelText(
      "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock"
    )
    fireEvent.click(warning)
    expect(
      await screen.findByText(
        "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock",
        { selector: "[data-slot=popover-content]" }
      )
    ).toBeTruthy()
    expect(summaryValue("Bobine")).toBe("PETG Prusament orange")
  })

  it("shows the spool warning when hovering it", async () => {
    resetSpoolsFake([{ ...orange, netWeightGrams: 5 }])
    await readFile()

    const trigger = screen.getByLabelText(
      "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock"
    )
    fireEvent.pointerEnter(trigger, { pointerType: "mouse" })
    fireEvent.pointerMove(trigger, { pointerType: "mouse" })
    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    expect(
      await screen.findByText(
        "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock",
        { selector: "[data-slot=popover-content]" }
      )
    ).toBeTruthy()
  })

  it("shows the weight recalculated from the volume for a spool of another density", async () => {
    resetSpoolsFake([{ ...orange, densityThousandths: 1100 }])
    await readFile()

    expect(summaryValue("Filament")).toBe("9,82 g · PETG")
    expect(
      screen.getByText(
        "Poids recalculé depuis le volume, à la densité de la bobine."
      )
    ).toBeTruthy()
  })

  it("lets the spool be chosen among those of the G-code's material and brand, or created", async () => {
    resetSpoolsFake([
      spoolRow(1, "PETG", "Prusament", "noir", "#2b2b33", {
        netWeightGrams: 5
      }),
      spoolRow(2, "PLA", "Prusament", "orange", "#f2701d"),
      spoolRow(3, "PETG", "Prusament", "bleu", "#1e66d0")
    ])
    await readFile()

    expect(screen.queryByText(/^Bobine et imprimante reconnues/)).toBeNull()
    const alert = screen.getByRole("status")
    expect(alert.textContent).toBe(
      "Le G-code demande PETG Prusament, couleur #F2701D : aucune bobine de cette couleur. Choisissez la bobine ou créez-la.Créer la bobine"
    )
    fireEvent.click(screen.getByRole("combobox", { name: "Bobine" }))
    const option = await screen.findByRole("option", {
      name: "PETG Prusament noir"
    })
    expect(
      screen.getAllByRole("option").map((item) => item.textContent)
    ).toEqual(["PETG Prusament bleu", "PETG Prusament noir"])
    fireEvent.keyDown(option, { key: "Enter" })

    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Bobine" }).textContent
      ).toContain("PETG Prusament noir")
    )
    expect(
      screen.getByLabelText(
        "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock"
      )
    ).toBeTruthy()
    fireEvent.click(
      within(alert).getByRole("button", { name: "Créer la bobine" })
    )
    expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
  })

  it("offers to create the spool the G-code asks for when none matches, filled from the G-code", async () => {
    resetSpoolsFake()
    await readFile()

    expect(summaryValue("Bobine")).toBe("Aucune bobine en stock")
    expect(screen.queryByText(/reconnue d’après/)).toBeNull()
    const alert = screen.getByRole("status")
    expect(alert.textContent).toBe(
      "Le G-code demande PETG Prusament, couleur #F2701D : aucune bobine ne correspond.Créer la bobine"
    )

    fireEvent.click(
      within(alert).getByRole("button", { name: "Créer la bobine" })
    )

    expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
    expect((screen.getByLabelText("Matériau") as HTMLInputElement).value).toBe(
      "PETG"
    )
    expect((screen.getByLabelText("Marque") as HTMLInputElement).value).toBe(
      "Prusament"
    )
    expect(
      (screen.getByLabelText("Choisir une autre couleur") as HTMLInputElement)
        .value
    ).toBe("#f2701d")
    expect(
      (screen.getByLabelText("Nom de la couleur") as HTMLInputElement).value
    ).toBe("")
    expect(
      screen.getByText(
        "Matériau, marque et teinte repris du G-code : les prochains fichiers avec ce profil retrouveront cette bobine."
      )
    ).toBeTruthy()
  })

  it("takes the palette name when the G-code's color is in the palette", async () => {
    resetSpoolsFake()
    const turquoise = sampleGcode.replace(
      "; filament_colour = #F2701D",
      "; filament_colour = #26A69A"
    )
    await readFile(newQuoteFixture, gcodeFile(turquoise))

    fireEvent.click(screen.getByRole("button", { name: "Créer la bobine" }))

    expect(await screen.findByText("Choisie : Turquoise")).toBeTruthy()
    expect(screen.queryByLabelText("Nom de la couleur")).toBeNull()
  })

  it("saves the spool created from the G-code, shows it, and finds it in the next G-code", async () => {
    resetSpoolsFake()
    await readFile()
    fireEvent.click(screen.getByRole("button", { name: "Créer la bobine" }))
    await screen.findByText("Nouvelle bobine")
    fireEvent.change(screen.getByLabelText("Nom de la couleur"), {
      target: { value: "orange vif" }
    })
    fireEvent.change(screen.getByLabelText("Prix d’achat"), {
      target: { value: "29,99" }
    })

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Bobine ajoutée.")
    )
    expect(createSpool).toHaveBeenCalledWith(1, {
      material: "PETG",
      brand: "Prusament",
      colorName: "orange vif",
      color: "#f2701d",
      netWeightGrams: 1000,
      purchasePriceCents: 2999,
      alertThresholdGrams: 150
    })
    expect(fakeSpoolRows()).toMatchObject([{ densityThousandths: 1270 }])
    await waitFor(() =>
      expect(summaryValue("Bobine")).toBe("PETG Prusament orange vif")
    )
    expect(screen.queryByRole("status")).toBeNull()

    cleanup()
    await readFile()
    expect(summaryValue("Bobine")).toBe("PETG Prusament orange vif")
  })

  it("shows the quote form, client first, its designation filled with the part name", async () => {
    await readFile()

    const client = screen.getByLabelText("Client")
    const subject = screen.getByLabelText("Objet") as HTMLInputElement
    expect(client.textContent).toContain("Thomas Rey")
    expect(subject.value).toBe("1-barrel-short")
    expect(
      client.compareDocumentPosition(subject) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      (screen.getByLabelText("Désignation") as HTMLInputElement).value
    ).toBe("phone-stand")
    expect(
      screen.getByText("Repris du nom du fichier STL, à corriger au besoin.")
    ).toBeTruthy()
    expect(
      (screen.getByLabelText("Marge réelle") as HTMLInputElement).value
    ).toBe("55 %")
    expect((screen.getByLabelText("Quantité") as HTMLInputElement).value).toBe(
      "1"
    )
    expect(
      screen
        .getByRole("link", { name: "Calculer le devis" })
        .getAttribute("href")
    ).toBe("/quotes/D-20261208-01")
  })

  it("switches between a catalog product and a one-off part", async () => {
    await readFile()

    const product = screen.getByRole("button", {
      name: "Un produit du catalogue"
    })
    expect(
      screen
        .getByRole("button", { name: "Une pièce ponctuelle" })
        .getAttribute("aria-pressed")
    ).toBe("true")

    fireEvent.click(product)

    expect(product.getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByLabelText("Produit").textContent).toContain(
      "Canon court classique"
    )
    expect(screen.getByLabelText("Produit").textContent).not.toContain("marge")
    expect(screen.queryByLabelText("Désignation")).toBeNull()
    expect(screen.queryByLabelText("Marge réelle")).toBeNull()
    expect(screen.getByLabelText("Quantité")).toBeTruthy()
  })
})
