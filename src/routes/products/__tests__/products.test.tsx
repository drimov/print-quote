import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { resetProductsFake } from "@/data/products.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { ProductsScreen } from "@/routes/products/-components/products-screen"
import { gcodeFile, sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  addProduct,
  listProducts,
  type NewProduct
} from "@/services/products.service"
import { defaultMinutes } from "@/services/products.validator"
import { importSlicedFile } from "@/services/sliced-file.service"
import { decodeGcodeUpload } from "@/services/sliced-file.validator"

vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import {
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

// The server functions, run on the fakes.
const save = vi.fn((input: NewProduct) => run(addProduct(input)))
const importGcode = vi.fn((form: FormData) =>
  runResultOnFakes(importSlicedFile(decodeGcodeUpload(form)))
)

beforeEach(() => {
  resetPrintersFake()
  resetProductsFake()
  resetSlicedFilesFake()
  resetSpoolsFake()
  save.mockClear()
  importGcode.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
})
afterEach(cleanup)

async function renderProducts() {
  const products = await run(listProducts)
  return renderScreen(
    <ProductsScreen
      products={products}
      addProduct={save}
      importGcode={importGcode}
    />
  )
}

const minuteLabels = [
  "Design et réparation (par lot), minutes",
  "Préparation dans le slicer (par lot), minutes",
  "Lancement (par plateau), minutes",
  "Retrait et supports (par pièce), minutes",
  "Finition (par pièce), minutes",
  "Contrôle qualité (par pièce), minutes"
]

async function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }))
  return within(await screen.findByRole("dialog", { name: "Nouveau produit" }))
}

type Form = Awaited<ReturnType<typeof openForm>>

function fill(form: Form, values: [string, string][]) {
  for (const [label, value] of values)
    fireEvent.change(form.getByLabelText(label, { exact: true }), {
      target: { value }
    })
}

async function chooseGcode(form: Form, file = gcodeFile()) {
  fireEvent.change(form.getByLabelText("G-code du plateau"), {
    target: { files: [file] }
  })
}

async function readGcodeIn(form: Form) {
  await chooseGcode(form)
  await form.findByText("phone-stand.gcode")
}

const saveButton = (form: Form) =>
  form.getByRole("button", { name: "Enregistrer" })

describe("ProductsScreen", () => {
  it("shows each product with its filament, printer, plate, print settings and real margin", async () => {
    const file = await run(addSlicedFile(sampleValues))
    await run(
      addProduct({
        name: "Support de téléphone",
        slicedFileId: file.id,
        ...defaultMinutes,
        realMarginPercent: 50
      })
    )
    await renderProducts()

    expect(screen.getByRole("heading", { name: "Produits" })).toBeTruthy()
    expect(
      screen.getByRole("heading", { name: "Support de téléphone" })
    ).toBeTruthy()
    expect(screen.getByText("PETG Prusament, 5,67 g par pièce")).toBeTruthy()
    expect(
      screen.getByText("Voron 2.4 350, plateau de 2 h 05 pour 2 pièce(s)")
    ).toBeTruthy()
    expect(
      screen.getByText("Réglages d’impression : 0,20 mm · 25 % · 4 parois")
    ).toBeTruthy()
    expect(screen.getByText("Marge réelle")).toBeTruthy()
    expect(screen.getByText("50 %")).toBeTruthy()
    // The price of a piece needs a quote's computation (stories 15 and 16).
    expect(screen.queryByText("Prix d’une pièce")).toBeNull()
  })

  it("names no printer when the G-code gives no model", async () => {
    const file = await run(addSlicedFile({ ...sampleValues, printerModel: "" }))
    await run(
      addProduct({
        name: "Support de téléphone",
        slicedFileId: file.id,
        ...defaultMinutes,
        realMarginPercent: 50
      })
    )
    await renderProducts()

    expect(
      screen.getByText(
        "Imprimante non indiquée, plateau de 2 h 05 pour 2 pièce(s)"
      )
    ).toBeTruthy()
  })

  it("with no product, the empty state invites to add one", async () => {
    await renderProducts()

    expect(
      screen.getByText(
        "Aucun produit. Ajoutez-en un avec le G-code de son plateau et sa marge réelle."
      )
    ).toBeTruthy()
    expect(
      screen.getByRole("button", { name: "Ajouter un produit" })
    ).toBeTruthy()
  })

  it("opens the new product form with the minutes prefilled", async () => {
    await renderProducts()

    const form = await openForm()
    expect((form.getByLabelText("Nom") as HTMLInputElement).value).toBe("")
    const input = form.getByLabelText("G-code du plateau") as HTMLInputElement
    expect(input.type).toBe("file")
    expect(input.accept).toBe(".gcode")
    expect(
      (form.getByLabelText("Marge réelle") as HTMLInputElement).value
    ).toBe("")
    expect(
      minuteLabels.map(
        (label) => (form.getByLabelText(label) as HTMLInputElement).value
      )
    ).toEqual(["0 min", "10 min", "5 min", "3 min", "5 min", "2 min"])
    expect(
      form.getByText(
        "Minutes de main-d’œuvre par étape : reprises par chaque devis de ce produit."
      )
    ).toBeTruthy()
  })

  it("reads the plate's G-code, saves the product with its edited minutes and confirms", async () => {
    await renderProducts()
    const form = await openForm()

    await readGcodeIn(form)
    expect(importGcode).toHaveBeenCalledOnce()
    expect(form.getByText("0,20 mm · 25 % · 4 parois")).toBeTruthy()
    fill(form, [
      ["Nom", "Support de téléphone"],
      ["Marge réelle", "50 %"],
      ["Finition (par pièce), minutes", "12"]
    ])
    fireEvent.click(saveButton(form))

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Produit ajouté.")
    )
    expect(save).toHaveBeenCalledWith({
      name: "Support de téléphone",
      slicedFileId: 1,
      ...defaultMinutes,
      finishingMinutes: 12,
      realMarginPercent: 50
    })
    const [product] = await run(listProducts)
    expect(product?.name).toBe("Support de téléphone")
    expect(screen.queryByRole("dialog", { name: "Nouveau produit" })).toBeNull()
  })

  it("refuses a product without a name, or with a name over 80 characters", async () => {
    await renderProducts()
    const form = await openForm()
    await readGcodeIn(form)
    fill(form, [["Marge réelle", "50 %"]])

    fireEvent.click(saveButton(form))
    expect(
      await form.findByText("Le nom est obligatoire, 80 caractères au plus.")
    ).toBeTruthy()
    fill(form, [["Nom", "a".repeat(81)]])
    fireEvent.click(saveButton(form))
    expect(
      form.getByText("Le nom est obligatoire, 80 caractères au plus.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a real margin above 95 %", async () => {
    await renderProducts()
    const form = await openForm()
    await readGcodeIn(form)
    fill(form, [
      ["Nom", "Support de téléphone"],
      ["Marge réelle", "96 %"]
    ])

    fireEvent.click(saveButton(form))

    expect(
      await form.findByText("La marge réelle va de 0 à 95 %.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a product without a G-code, or with minutes that are not whole", async () => {
    await renderProducts()
    const form = await openForm()
    fill(form, [
      ["Nom", "Support de téléphone"],
      ["Marge réelle", "50"],
      ["Lancement (par plateau), minutes", "2,5"]
    ])

    fireEvent.click(saveButton(form))

    expect(await form.findByText("Importez le G-code du plateau.")).toBeTruthy()
    expect(
      form.getByText("Les minutes valent 0 ou plus, en nombre entier.")
    ).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
  })

  it("refuses a G-code it cannot read", async () => {
    await renderProducts()
    const form = await openForm()

    await chooseGcode(form, gcodeFile("Shopping list", "notes.txt"))

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Ce fichier n’est pas un G-code d’OrcaSlicer lisible : exportez-le à nouveau depuis OrcaSlicer."
      )
    )
    expect(form.queryByText("notes.txt")).toBeNull()
  })
})
