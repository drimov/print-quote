import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react"
import { useState } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  electricityExample,
  laborRatesExample
} from "@/data/__tests__/settings-fixtures"
import {
  addClient as insertClient,
  fakeClientRows,
  resetClientsFake
} from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  addProduct,
  archiveProduct,
  resetProductsFake
} from "@/data/products.repository.fake"
import { resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  fakeSlicedFileRows,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import type { Spool } from "@/data/spool.repository"
import { fakeSpoolRows, resetSpoolsFake } from "@/data/spool.repository.fake"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { ImportGcode } from "@/routes/-components/gcode-import"
import {
  NewQuoteScreen,
  type AddTo
} from "@/routes/quotes/-components/new-quote-screen"
import {
  fileOfSize,
  gcodeFile,
  sampleGcode,
  sampleThumbnail,
  sampleValues
} from "@/services/__tests__/gcode-fixtures"
import {
  addClient,
  listClients,
  type ActiveClient,
  type NewClient
} from "@/services/clients.service"
import {
  listProducts,
  productSlicedFile,
  type ProductRow
} from "@/services/products.service"
import { defaultMinutes } from "@/services/products.validator"
import {
  addProductQuoteLine,
  addQuoteLine,
  createProductQuote,
  createQuote,
  getQuote
} from "@/services/quotes.service"
import type {
  NewProductQuoteFields,
  NewProductQuoteLineFields,
  NewQuoteFields,
  NewQuoteLineFields
} from "@/services/quotes.validator"
import {
  addSpoolFromSlicedFile,
  findSpool,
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
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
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
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)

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
const createSpool = vi.fn(
  (slicedFileId: number, spool: SpoolInput, quantity: number) =>
    runOnFakes(addSpoolFromSlicedFile(slicedFileId, spool, quantity))
)
const findSpoolFn = vi.fn((slicedFileId: number, quantity: number) =>
  runOnFakes(findSpool(slicedFileId, quantity))
)
const createQuoteFn = vi.fn((input: NewQuoteFields) =>
  runResultOnFakes(createQuote(input))
)
const addClientFn = vi.fn((input: NewClient) => runOnFakes(addClient(input)))
const addQuoteLineFn = vi.fn((number: string, input: NewQuoteLineFields) =>
  runResultOnFakes(addQuoteLine(number, input))
)
const addProductQuoteLineFn = vi.fn(
  (number: string, input: NewProductQuoteLineFields) =>
    runResultOnFakes(addProductQuoteLine(number, input))
)
const productSlicedFileFn = vi.fn((productId: number) =>
  runOnFakes(productSlicedFile(productId))
)
const createProductQuoteFn = vi.fn((input: NewProductQuoteFields) =>
  runResultOnFakes(createProductQuote(input))
)

const thomas: NewClient = {
  company: null,
  contactLastName: "Rey",
  contactFirstName: "Thomas",
  email: "thomas.rey@exemple.fr",
  address: null
}

beforeEach(() => {
  resetPrintersFake([printer("Prusa MK4S"), printer("Voron 2.4 350")])
  resetSlicedFilesFake()
  resetSpoolsFake([orange])
  resetClientsFake()
  resetQuotesFake()
  resetProductsFake()
  resetSettingsFake({ ...laborRatesExample, ...electricityExample })
  importGcode.mockClear()
  productSlicedFileFn.mockClear()
  createProductQuoteFn.mockClear()
  createSpool.mockClear()
  findSpoolFn.mockClear()
  createQuoteFn.mockClear()
  addClientFn.mockClear()
  addQuoteLineFn.mockClear()
  addProductQuoteLineFn.mockClear()
  vi.spyOn(toast, "error").mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

// The screen as its route gives it: the clients of the loader, read again
// once a client is added (the route data is reloaded).
function NewQuotePage({
  initialClients,
  products,
  importGcode: read = importGcode,
  addTo
}: {
  initialClients: ActiveClient[]
  products: ProductRow[]
  importGcode?: ImportGcode
  addTo?: AddTo
}) {
  const [clients, setClients] = useState(initialClients)
  return (
    <NewQuoteScreen
      addTo={addTo}
      clients={clients}
      products={products}
      productSlicedFile={productSlicedFileFn}
      createProductQuote={createProductQuoteFn}
      importGcode={read}
      createSpool={createSpool}
      findSpool={findSpoolFn}
      createQuote={createQuoteFn}
      addClient={async (input) => {
        const id = await addClientFn(input)
        setClients(await runOnFakes(listClients))
        return id
      }}
    />
  )
}

async function renderNewQuote(read?: ImportGcode) {
  return renderScreen(
    <NewQuotePage
      initialClients={await runOnFakes(listClients)}
      products={await runOnFakes(listProducts)}
      importGcode={read}
    />
  )
}

function chooseFile(file: File) {
  fireEvent.change(screen.getByLabelText("Fichier G-code"), {
    target: { files: [file] }
  })
}

async function readFile(file = gcodeFile()) {
  await renderNewQuote()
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
    await readFile(gcodeFile(noModel))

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
    await renderNewQuote(() => Promise.reject(new Error("network")))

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

  it("checks the spool's stock again for each quantity typed", async () => {
    // One part: 5,67 g; 10 g in stock.
    resetSpoolsFake([{ ...orange, netWeightGrams: 10 }])
    await readFile()
    const warning =
      "Attention : filament insuffisant, 11,34 g nécessaires pour 10 g en stock"
    expect(screen.queryByLabelText(warning)).toBeNull()

    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "2" }
    })

    expect(await screen.findByLabelText(warning)).toBeTruthy()
    expect(findSpoolFn).toHaveBeenLastCalledWith(1, 2)

    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "abc" }
    })
    expect(findSpoolFn).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText(warning)).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "1" }
    })
    await waitFor(() => expect(screen.queryByLabelText(warning)).toBeNull())
  })

  it("weighs the need against the stock of all the spools of the reference", async () => {
    resetSpoolsFake([
      { ...orange, netWeightGrams: 3 },
      { ...orange, id: 2, netWeightGrams: 3 }
    ])
    await readFile()

    expect(
      screen.queryByLabelText(
        "Attention : filament insuffisant, 5,67 g nécessaires pour 3 g en stock"
      )
    ).toBeNull()
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "2" }
    })
    expect(
      await screen.findByLabelText(
        "Attention : filament insuffisant, 11,34 g nécessaires pour 6 g en stock"
      )
    ).toBeTruthy()
  })

  it("checks the stock of the spool created for the quantity typed", async () => {
    resetSpoolsFake()
    await readFile()
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "2" }
    })
    await waitFor(() => expect(findSpoolFn).toHaveBeenCalledWith(1, 2))
    fireEvent.click(screen.getByRole("button", { name: "Créer la bobine" }))
    await screen.findByText("Nouvelle bobine")
    fireEvent.change(screen.getByLabelText("Nom de la couleur"), {
      target: { value: "orange vif" }
    })
    fireEvent.change(screen.getByLabelText("Poids de filament"), {
      target: { value: "10 g" }
    })
    fireEvent.change(screen.getByLabelText("Prix d’achat"), {
      target: { value: "29,99" }
    })

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    expect(
      await screen.findByLabelText(
        "Attention : filament insuffisant, 11,34 g nécessaires pour 10 g en stock"
      )
    ).toBeTruthy()
    expect(createSpool).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ netWeightGrams: 10 }),
      2
    )
  })

  it("calculates the quote even when the spool's stock is short", async () => {
    resetSpoolsFake([{ ...orange, netWeightGrams: 10 }])
    await runOnFakes(insertClient(thomas))
    const { router } = await renderNewQuote()
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.click(screen.getByRole("combobox", { name: "Client" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Thomas Rey" }),
      { key: "Enter" }
    )
    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "50 %" }
    })
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "10" }
    })
    await screen.findByLabelText(
      "Attention : filament insuffisant, 56,70 g nécessaires pour 10 g en stock"
    )
    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/quotes\/D-\d{8}-01$/)
    )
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
    await readFile(gcodeFile(turquoise))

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
    expect(createSpool).toHaveBeenCalledWith(
      1,
      {
        material: "PETG",
        brand: "Prusament",
        colorName: "orange vif",
        color: "#f2701d",
        netWeightGrams: 1000,
        purchasePriceCents: 2999,
        alertThresholdGrams: 150
      },
      1
    )
    expect(fakeSpoolRows()).toMatchObject([{ densityThousandths: 1270 }])
    await waitFor(() =>
      expect(summaryValue("Bobine")).toBe("PETG Prusament orange vif")
    )
    expect(screen.queryByRole("status")).toBeNull()

    cleanup()
    await readFile()
    expect(summaryValue("Bobine")).toBe("PETG Prusament orange vif")
  })

  it("shows the quote form, client first, its subject and designation filled with the part name", async () => {
    await readFile()

    const client = screen.getByRole("combobox", { name: "Client" })
    const subject = screen.getByLabelText("Objet") as HTMLInputElement
    expect(subject.value).toBe("phone-stand")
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
    ).toBe("")
    expect((screen.getByLabelText("Quantité") as HTMLInputElement).value).toBe(
      "1"
    )
    expect(
      screen.getByRole("button", { name: "Calculer le devis" })
    ).toBeTruthy()
    expect(
      screen
        .getByRole("button", { name: "Une pièce ponctuelle" })
        .getAttribute("aria-pressed")
    ).toBe("true")
    expect(
      screen
        .getByRole("button", { name: "Un produit du catalogue" })
        .getAttribute("aria-pressed")
    ).toBe("false")
  })

  it("creates a client from the form and chooses it", async () => {
    await readFile()

    fireEvent.click(screen.getByRole("combobox", { name: "Client" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Nouveau client…" }),
      { key: "Enter" }
    )
    const form = await screen.findByRole("dialog", { name: "Nouveau client" })
    fireEvent.change(within(form).getByLabelText("Société"), {
      target: { value: "Garage Moreau" }
    })
    fireEvent.change(within(form).getByLabelText("Email"), {
      target: { value: "contact@garage-moreau.fr" }
    })
    fireEvent.click(within(form).getByRole("button", { name: "Enregistrer" }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Client ajouté.")
    )
    expect(fakeClientRows()).toMatchObject([{ company: "Garage Moreau" }])
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Client" }).textContent
      ).toContain("Garage Moreau")
    )
  })

  it("calculates the quote with the spool and printer of the G-code, then opens it", async () => {
    await runOnFakes(insertClient(thomas))
    const { router } = await renderNewQuote()
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.click(screen.getByRole("combobox", { name: "Client" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Thomas Rey" }),
      { key: "Enter" }
    )
    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "50 %" }
    })
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "10" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    await waitFor(() =>
      expect(createQuoteFn).toHaveBeenCalledWith({
        clientId: 1,
        subject: "phone-stand",
        slicedFileId: 1,
        spoolId: 1,
        printerId: 2,
        name: "phone-stand",
        quantity: 10,
        realMarginPercent: 50
      })
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/quotes\/D-\d{8}-01$/)
    )
  })

  it("shows the label of a missing rate in a toast and stays on the form", async () => {
    await runOnFakes(insertClient(thomas))
    createQuoteFn.mockResolvedValueOnce({
      ok: false,
      error: "MissingSpoolPrice"
    })
    const { router } = await renderNewQuote()
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.click(screen.getByRole("combobox", { name: "Client" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Thomas Rey" }),
      { key: "Enter" }
    )
    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "50 %" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.MissingSpoolPrice)
    )
    expect(toast.error).not.toHaveBeenCalledWith(unexpectedError)
    expect(router.state.location.pathname).not.toMatch(/^\/quotes\/D-/)
  })

  it("refuses an empty subject, a quantity out of 1 to 999 and a margin above 95 %, without sending", async () => {
    await runOnFakes(insertClient(thomas))
    await readFile()

    fireEvent.change(screen.getByLabelText("Objet"), { target: { value: "" } })
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "1000" }
    })
    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "96 %" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    expect(
      await screen.findByText("L’objet est obligatoire, 80 caractères au plus.")
    ).toBeTruthy()
    expect(
      screen.getByText("La quantité va de 1 à 999, en nombre entier.")
    ).toBeTruthy()
    expect(screen.getByText("La marge réelle va de 0 à 95 %.")).toBeTruthy()
    expect(screen.getByText("Choisissez le client.")).toBeTruthy()
    expect(createQuoteFn).not.toHaveBeenCalled()
  })

  it("asks for the spool when none is chosen, and for the printer when its model is unknown", async () => {
    resetPrintersFake([printer("Prusa MK4S")])
    resetSpoolsFake([spoolRow(1, "PETG", "Prusament", "noir", "#2b2b33")])
    await readFile()

    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    expect(await screen.findByText("Choisissez la bobine.")).toBeTruthy()
    expect(screen.getByText("Choisissez l’imprimante.")).toBeTruthy()
    expect(createQuoteFn).not.toHaveBeenCalled()
  })
})

// Two products of the catalog on the sample G-code's plate (PETG Prusament
// #F2701D, Voron 2.4 350); the second one archived.
async function addProducts() {
  const file = await runOnFakes(addSlicedFile(sampleValues))
  const product = (name: string) =>
    runOnFakes(
      addProduct({
        name,
        slicedFileId: file.id,
        ...defaultMinutes,
        realMarginPercent: 40
      })
    )
  const silencieux = await product("Silencieux")
  const archived = await product("Canon court")
  await runOnFakes(archiveProduct(archived, new Date("2026-12-01T09:00:00Z")))
  return silencieux
}

// 2 parts of 5,67 g for 10 g in stock.
const stockWarning =
  "Attention : filament insuffisant, 11,34 g nécessaires pour 10 g en stock"

async function chooseProductKind() {
  fireEvent.click(
    screen.getByRole("button", { name: "Un produit du catalogue" })
  )
  fireEvent.click(await screen.findByRole("combobox", { name: "Produit" }))
}

describe("NewQuoteScreen, a product of the catalog", () => {
  it("offers the products of the catalog, never an archived one", async () => {
    await addProducts()
    await renderNewQuote()

    await chooseProductKind()

    expect(
      screen
        .getByRole("button", { name: "Un produit du catalogue" })
        .getAttribute("aria-pressed")
    ).toBe("true")
    expect(
      (await screen.findAllByRole("option")).map((option) => option.textContent)
    ).toEqual(["Silencieux"])
    expect(
      screen.queryByText("Déposez le G-code exporté d’OrcaSlicer")
    ).toBeNull()
  })

  it("asks for the product before the subject, which takes its name", async () => {
    await addProducts()
    await renderNewQuote()

    await chooseProductKind()

    const product = screen.getByRole("combobox", { name: "Produit" })
    const subject = screen.getByLabelText("Objet")
    expect(
      product.compareDocumentPosition(subject) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("shows the product's G-code with its spool and printer, the subject filled with its name", async () => {
    await addProducts()
    await renderNewQuote()

    await chooseProductKind()
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Silencieux" }),
      {
        key: "Enter"
      }
    )

    expect(await screen.findByText("phone-stand.gcode")).toBeTruthy()
    expect(productSlicedFileFn).toHaveBeenCalledWith(1)
    expect(summaryValue("Bobine")).toBe("PETG Prusament orange")
    expect(summaryValue("Imprimante")).toBe("Voron 2.4 350")
    expect((screen.getByLabelText("Objet") as HTMLInputElement).value).toBe(
      "Silencieux"
    )
    // The designation and the real margin are the product's.
    expect(screen.queryByLabelText("Désignation")).toBeNull()
    expect(screen.queryByLabelText("Marge réelle")).toBeNull()
  })

  it("calculates the quote of the product with its spool and printer, then opens it", async () => {
    await runOnFakes(insertClient(thomas))
    const productId = await addProducts()
    const { router } = await renderNewQuote()

    await chooseProductKind()
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Silencieux" }),
      {
        key: "Enter"
      }
    )
    await screen.findByText("phone-stand.gcode")
    fireEvent.click(screen.getByRole("combobox", { name: "Client" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Thomas Rey" }),
      { key: "Enter" }
    )
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "4" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Calculer le devis" }))

    await waitFor(() =>
      expect(createProductQuoteFn).toHaveBeenCalledWith({
        clientId: 1,
        subject: "Silencieux",
        productId,
        spoolId: 1,
        printerId: 2,
        quantity: 4
      })
    )
    expect(createQuoteFn).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/quotes\/D-\d{8}-01$/)
    )
  })

  it("checks the stock of the product's spool for each quantity typed", async () => {
    // One part: 5,67 g; 10 g in stock.
    resetSpoolsFake([{ ...orange, netWeightGrams: 10 }])
    await addProducts()
    await renderNewQuote()

    await chooseProductKind()
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Silencieux" }),
      { key: "Enter" }
    )
    await screen.findByText("phone-stand.gcode")
    expect(screen.queryByLabelText(stockWarning)).toBeNull()
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "2" }
    })

    expect(await screen.findByLabelText(stockWarning)).toBeTruthy()
    expect(findSpoolFn).toHaveBeenLastCalledWith(1, 2)
  })

  it("checks the stock of the product's spool for a quantity typed before choosing it", async () => {
    resetSpoolsFake([{ ...orange, netWeightGrams: 10 }])
    await addProducts()
    await renderNewQuote()

    fireEvent.click(
      screen.getByRole("button", { name: "Un produit du catalogue" })
    )
    fireEvent.change(await screen.findByLabelText("Quantité"), {
      target: { value: "2" }
    })
    fireEvent.click(screen.getByRole("combobox", { name: "Produit" }))
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Silencieux" }),
      { key: "Enter" }
    )

    expect(await screen.findByLabelText(stockWarning)).toBeTruthy()
    expect(findSpoolFn).toHaveBeenLastCalledWith(1, 2)
  })

  it("asks for the product before calculating, without sending", async () => {
    await addProducts()
    await renderNewQuote()

    fireEvent.click(
      screen.getByRole("button", { name: "Un produit du catalogue" })
    )
    fireEvent.click(
      await screen.findByRole("button", { name: "Calculer le devis" })
    )

    expect(await screen.findByText("Choisissez le produit.")).toBeTruthy()
    expect(screen.getByText("Choisissez le client.")).toBeTruthy()
    expect(createProductQuoteFn).not.toHaveBeenCalled()
  })
})

// A draft of Thomas Rey, its piece on the sample plate (sliced file 1).
async function draftToAddTo(): Promise<AddTo> {
  const clientId = await runOnFakes(insertClient(thomas))
  const file = await runOnFakes(addSlicedFile(sampleValues))
  const created = await runResultOnFakes(
    createQuote({
      clientId,
      subject: "Supports de téléphone",
      slicedFileId: file.id,
      spoolId: 1,
      printerId: 2,
      name: "phone-stand",
      quantity: 2,
      realMarginPercent: 50
    })
  )
  if (!created.ok) throw new Error("The quote was not created")
  return {
    quoteNumber: created.value,
    clientName: "Thomas Rey",
    subject: "Supports de téléphone",
    addQuoteLine: addQuoteLineFn,
    addProductQuoteLine: addProductQuoteLineFn
  }
}

async function renderAddPiece(addTo: AddTo) {
  return renderScreen(
    <NewQuotePage
      initialClients={await runOnFakes(listClients)}
      products={await runOnFakes(listProducts)}
      addTo={addTo}
    />
  )
}

describe("NewQuoteScreen, a piece added to a draft", () => {
  it("names the quote the piece goes to, and asks for neither client nor subject", async () => {
    const addTo = await draftToAddTo()
    await renderAddPiece(addTo)

    expect(
      screen.getByRole("heading", { level: 1, name: "Ajouter une pièce" })
    ).toBeTruthy()
    expect(
      screen.getByText(
        `Au devis ${addTo.quoteNumber} : Thomas Rey, Supports de téléphone.`
      )
    ).toBeTruthy()
    expect(
      screen.getByRole("link", { name: "Retour au devis" }).getAttribute("href")
    ).toBe(`/quotes/${addTo.quoteNumber}`)

    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    expect(screen.queryByRole("combobox", { name: "Client" })).toBeNull()
    expect(screen.queryByLabelText("Objet")).toBeNull()
    expect(
      (screen.getByLabelText("Désignation") as HTMLInputElement).value
    ).toBe("phone-stand")
    expect(
      screen.getByRole("button", { name: "Ajouter la pièce" })
    ).toBeTruthy()
    expect(
      screen.queryByRole("button", { name: "Calculer le devis" })
    ).toBeNull()
  })

  it("adds the one-off part to the draft, then opens the quote on it", async () => {
    const addTo = await draftToAddTo()
    const { router } = await renderAddPiece(addTo)
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.change(screen.getByLabelText("Désignation"), {
      target: { value: "cable-clip" }
    })
    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "40 %" }
    })
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "4" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Ajouter la pièce" }))

    await waitFor(() =>
      expect(addQuoteLineFn).toHaveBeenCalledWith(addTo.quoteNumber, {
        slicedFileId: 2,
        spoolId: 1,
        printerId: 2,
        name: "cable-clip",
        quantity: 4,
        realMarginPercent: 40
      })
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/quotes/${addTo.quoteNumber}`
      )
    )
    expect(router.state.location.search).toEqual({ line: 2 })
    expect(toast.success).toHaveBeenCalledWith("Pièce ajoutée.")
    expect(createQuoteFn).not.toHaveBeenCalled()
    const quote = await runOnFakes(getQuote(addTo.quoteNumber))
    expect(
      quote?.lines.map((line) => `${line.quantity} × ${line.name}`)
    ).toEqual(["2 × phone-stand", "4 × cable-clip"])
  })

  it("adds a product of the catalog to the draft", async () => {
    const addTo = await draftToAddTo()
    const productId = await addProducts()
    const { router } = await renderAddPiece(addTo)

    await chooseProductKind()
    fireEvent.keyDown(
      await screen.findByRole("option", { name: "Silencieux" }),
      { key: "Enter" }
    )
    await screen.findByText("phone-stand.gcode")
    fireEvent.change(screen.getByLabelText("Quantité"), {
      target: { value: "3" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Ajouter la pièce" }))

    await waitFor(() =>
      expect(addProductQuoteLineFn).toHaveBeenCalledWith(addTo.quoteNumber, {
        productId,
        spoolId: 1,
        printerId: 2,
        quantity: 3
      })
    )
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ line: 2 })
    )
    expect(createProductQuoteFn).not.toHaveBeenCalled()
  })

  it("refuses the part as on a new quote, without sending", async () => {
    const addTo = await draftToAddTo()
    await renderAddPiece(addTo)
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.change(screen.getByLabelText("Désignation"), {
      target: { value: " " }
    })
    fireEvent.click(screen.getByRole("button", { name: "Ajouter la pièce" }))

    expect(
      await screen.findByText(
        "La désignation est obligatoire, 80 caractères au plus."
      )
    ).toBeTruthy()
    expect(screen.getByText("La marge réelle va de 0 à 95 %.")).toBeTruthy()
    expect(screen.queryByText("Choisissez le client.")).toBeNull()
    expect(addQuoteLineFn).not.toHaveBeenCalled()
  })

  it("shows the label of a quote no longer a draft and stays on the form", async () => {
    const addTo = await draftToAddTo()
    addQuoteLineFn.mockResolvedValueOnce({ ok: false, error: "QuoteNotDraft" })
    const { router } = await renderAddPiece(addTo)
    chooseFile(gcodeFile())
    await screen.findByText("phone-stand.gcode")

    fireEvent.change(screen.getByLabelText("Marge réelle"), {
      target: { value: "40 %" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Ajouter la pièce" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    expect(router.state.location.pathname).toBe("/")
  })
})
