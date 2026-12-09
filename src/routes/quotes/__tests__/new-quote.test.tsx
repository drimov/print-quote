import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import {
  lowStockNewQuoteFixture,
  newQuoteFixture,
  unknownSpoolNewQuoteFixture
} from "@/routes/quotes/-components/new-quote.fixtures"

afterEach(cleanup)

async function readFile(data = newQuoteFixture) {
  await renderScreen(<NewQuoteScreen {...data} />)
  fireEvent.click(screen.getByRole("button", { name: "Choisir un fichier" }))
  await screen.findByText("1-barrel-short.gcode")
}

function summaryValue(label: string) {
  const row = screen.getByText(label).closest("tr")
  if (!row) throw new Error(`No summary row ${label}`)
  return row.lastElementChild?.textContent
}

describe("NewQuoteScreen", () => {
  it("starts on the drop zone for the OrcaSlicer G-code", async () => {
    await renderScreen(<NewQuoteScreen {...newQuoteFixture} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Nouveau devis" })
    ).toBeTruthy()
    expect(
      screen.getByText("Déposez le G-code exporté d’OrcaSlicer")
    ).toBeTruthy()
    expect(screen.queryByLabelText("Objet")).toBeNull()
  })

  it("shows the values read from the file", async () => {
    await readFile()

    expect(summaryValue("Filament")).toBe("16,65 g")
    expect(summaryValue("Supports")).toBe("Oui, arborescents (auto)")
    expect(summaryValue("Temps d’impression")).toBe("1 h 12 min 55 s")
    expect(summaryValue("Bobine")).toBe("ABS Artillery turquoise")
    expect(summaryValue("Imprimante")).toBe("Voron 2.4 350")
    expect(summaryValue("Pièces sur le plateau")).toBe("1")
    expect(summaryValue("Réglages d’impression")).toBe(
      "0,20 mm · 25 % · 4 parois"
    )
    expect(screen.queryByText("Profil de filament")).toBeNull()
    expect(
      screen.getByText(
        "Bobine et imprimante reconnues d’après le G-code (matériau, marque, couleur ; modèle)."
      )
    ).toBeTruthy()
    expect(screen.queryByLabelText(/^Attention/)).toBeNull()
  })

  it("warns when the matched spool lacks filament", async () => {
    await readFile(lowStockNewQuoteFixture)

    const warning = screen.getByLabelText(
      "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock"
    )
    fireEvent.click(warning)
    expect(
      await screen.findByText(
        "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock",
        { selector: "[data-slot=popover-content]" }
      )
    ).toBeTruthy()
    expect(summaryValue("Bobine")).toBe("ABS Artillery turquoise")
  })

  it("shows the spool warning when hovering it", async () => {
    await readFile(lowStockNewQuoteFixture)

    const trigger = screen.getByLabelText(
      "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock"
    )
    fireEvent.pointerEnter(trigger, { pointerType: "mouse" })
    fireEvent.pointerMove(trigger, { pointerType: "mouse" })
    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    expect(
      await screen.findByText(
        "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock",
        { selector: "[data-slot=popover-content]" }
      )
    ).toBeTruthy()
  })

  it("offers to create the spool the G-code asks for when none matches", async () => {
    await readFile(unknownSpoolNewQuoteFixture)

    expect(summaryValue("Bobine")).toBe("Aucune bobine en stock")
    expect(screen.queryByText(/^Bobine et imprimante reconnues/)).toBeNull()
    const alert = screen.getByRole("status")
    expect(alert.textContent).toBe(
      "Le G-code demande ABS Artillery, couleur #2B2B33 : aucune bobine ne correspond.Créer la bobine"
    )

    fireEvent.click(
      within(alert).getByRole("button", { name: "Créer la bobine" })
    )

    expect(await screen.findByText("Nouvelle bobine")).toBeTruthy()
    expect((screen.getByLabelText("Matériau") as HTMLInputElement).value).toBe(
      "ABS"
    )
    expect((screen.getByLabelText("Marque") as HTMLInputElement).value).toBe(
      "Artillery"
    )
    const colorName = screen.getByLabelText(
      "Nom de la couleur"
    ) as HTMLInputElement
    expect(colorName.value).toBe("")
    expect(colorName.placeholder).toBe("noir")
    expect(
      screen.getByRole("button", { name: "Noir" }).getAttribute("aria-pressed")
    ).toBe("true")
    expect(
      screen.getByText(
        "Matériau, marque et teinte repris du G-code : les prochains fichiers avec ce profil retrouveront cette bobine."
      )
    ).toBeTruthy()
  })

  it("shows the quote form, client first, filled from the file", async () => {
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
    ).toBe("1-barrel-short")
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
