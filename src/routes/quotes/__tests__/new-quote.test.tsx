import { cleanup, fireEvent, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { newQuoteFixture } from "@/routes/quotes/-components/new-quote.fixtures"

afterEach(cleanup)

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

  it("shows the values read from the file, then the quote form", async () => {
    await renderScreen(<NewQuoteScreen {...newQuoteFixture} />)

    fireEvent.click(screen.getByRole("button", { name: "Choisir un fichier" }))

    expect(await screen.findByText("1-barrel-short.gcode")).toBeTruthy()
    expect(screen.getByText("16,65 g, supports compris")).toBeTruthy()
    expect(screen.getByText("1 h 12 min 55 s")).toBeTruthy()
    expect(screen.getByText("ABS Artillery, #26A69A")).toBeTruthy()
    expect(screen.getByText("Voron 2.4 350, buse 0,4")).toBeTruthy()
    expect(
      screen.getByText(
        /^Bobine trouvée : ABS Artillery turquoise, 642 g en stock/
      )
    ).toBeTruthy()

    expect((screen.getByLabelText("Objet") as HTMLInputElement).value).toBe(
      "Canon court, pièce unique"
    )
    expect(screen.getByLabelText("Client").textContent).toContain("Thomas Rey")
    expect(screen.getByLabelText("Désignation")).toBeTruthy()
    expect(
      (screen.getByLabelText("Marge réelle de la pièce") as HTMLInputElement)
        .value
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
    await renderScreen(<NewQuoteScreen {...newQuoteFixture} />)
    fireEvent.click(screen.getByRole("button", { name: "Choisir un fichier" }))

    const product = await screen.findByRole("button", {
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
      "Canon court classique, marge réelle 33 %"
    )
    expect(screen.queryByLabelText("Désignation")).toBeNull()
  })
})
