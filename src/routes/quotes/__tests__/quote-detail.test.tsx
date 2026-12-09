import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { quoteDetails } from "@/routes/quotes/-components/quote-detail.fixtures"

function quote(quoteNumber: string) {
  const found = quoteDetails[quoteNumber]
  if (!found) throw new Error(`Missing fixture ${quoteNumber}`)
  return found
}

afterEach(cleanup)

describe("QuoteDetailScreen", () => {
  it("shows an accepted quote with its pieces, cost breakdown and summary", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "D-20261202-01" })
    ).toBeTruthy()
    expect(screen.getByText("Accepté")).toBeTruthy()
    expect(
      screen.getByText(
        "Boutique Tactical Lyon, Gearbox MP7 et silencieux. Émis le 2 déc., valable jusqu’au 1 janv. 2027."
      )
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: /4 × Gearbox MP7/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: /10 × Silencieux/ })).toBeTruthy()
    expect(screen.getByRole("link", { name: "Ajouter une pièce" })).toBeTruthy()
    expect(screen.getByText("Ajustements du devis")).toBeTruthy()

    expect(screen.getByText("1 410,23 €")).toBeTruthy()
    expect(screen.getByText("Acompte de 30 %")).toBeTruthy()
    expect(screen.queryByText("Sous-total des pièces")).toBeNull()
    expect(screen.getByText("1 156,06 €")).toBeTruthy()
    expect(screen.getByText("26,43 €/h")).toBeTruthy()
    expect(screen.getByText("43 h 44")).toBeTruthy()

    expect(screen.getByText("1 156,28 €")).toBeTruthy()
    expect(screen.getByText("289,07 €")).toBeTruthy()
    expect(screen.getByText("Usure machine")).toBeTruthy()
    expect(screen.getByText("127,19 €")).toBeTruthy()
    expect(screen.getByText("Finition (par pièce)")).toBeTruthy()

    expect(
      screen.getByRole("button", { name: "Enregistrer une impression" })
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Aperçu du PDF" })).toBeTruthy()
    expect(
      screen.getByText("3 déc. : Gearbox MP7, 95 g d’ASA, réussie")
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Supprimer" })).toBeTruthy()
  })

  it("shows the piece picked in the list", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    const second = screen.getByRole("button", { name: /10 × Silencieux/ })
    fireEvent.click(second)

    expect(second.getAttribute("aria-pressed")).toBe("true")
    expect(
      screen.getByRole("heading", { level: 2, name: "10 × Silencieux" })
    ).toBeTruthy()
    expect(screen.getByText("253,95 €")).toBeTruthy()
    expect(screen.getByText("82,50 €")).toBeTruthy()
  })

  it("offers to recalculate a draft and opens the email to send it", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261208-01")} />)

    expect(screen.getByText("Brouillon")).toBeTruthy()
    expect(
      screen.getByText("Réglages modifiés depuis le calcul de ce brouillon.")
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Recalculer" })).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Envoyer au client" }))
    const dialog = await screen.findByRole("dialog")
    expect(
      within(dialog).getByText("Envoyer le devis D-20261208-01")
    ).toBeTruthy()
    expect(
      within(dialog).getByDisplayValue("thomas.rey@exemple.fr")
    ).toBeTruthy()
    expect(
      within(dialog).getByDisplayValue(
        "Devis D-20261208-01 : Canon court, pièce unique"
      )
    ).toBeTruthy()
    expect(within(dialog).getByText("D-20261208-01.pdf joint")).toBeTruthy()
  })

  it("warns about missing stock on a sent quote and lists its actions", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261201-01")} />)

    expect(screen.getByText("Envoyé")).toBeTruthy()
    expect(
      screen.getByText(
        "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine."
      )
    ).toBeTruthy()
    for (const name of [
      "Marquer accepté",
      "Marquer refusé",
      "Modifier",
      "Renvoyer par email"
    ]) {
      expect(screen.getByRole("button", { name })).toBeTruthy()
    }
    expect(screen.queryByText("Recalculer")).toBeNull()
  })

  it("shows the subtotal and the rush surcharge only on a rushed quote", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261110-01")} />)

    expect(screen.getByText("Sous-total des pièces")).toBeTruthy()
    expect(screen.getByText("+ 20 %, soit 8,53 €")).toBeTruthy()
  })

  it("explains why a quote was cancelled", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261126-01")} />)

    expect(screen.getByText("Annulé")).toBeTruthy()
    expect(
      screen.getByText("Annulé le 1 déc. : remplacé par D-20261201-01.")
    ).toBeTruthy()
    expect(screen.getByRole("button", { name: "Aperçu du PDF" })).toBeTruthy()
  })

  it("shows a declined quote with only the PDF preview", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261114-01")} />)

    expect(screen.getByText("Refusé")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Aperçu du PDF" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Marquer accepté" })).toBeNull()
  })

  it("previews the PDF without costs or margin", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    fireEvent.click(screen.getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Devis D-20261202-01")).toBeTruthy()
    expect(
      within(dialog).getByText("14 rue Paul-Bert, 69003 Lyon")
    ).toBeTruthy()
    expect(within(dialog).getByText("987,16 €")).toBeTruthy()
    expect(within(dialog).queryByText(/Coût de revient/)).toBeNull()
    expect(within(dialog).queryByText(/Marge réelle/)).toBeNull()
  })

  it("records a print with a success or failure toggle", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    fireEvent.click(
      screen.getByRole("button", { name: "Enregistrer une impression" })
    )
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByDisplayValue("95 g")).toBeTruthy()
    const success = within(dialog).getByRole("button", { name: "Réussie" })
    const failure = within(dialog).getByRole("button", { name: "Ratée" })
    expect(success.getAttribute("aria-pressed")).toBe("true")

    fireEvent.click(failure)
    expect(failure.getAttribute("aria-pressed")).toBe("true")
    expect(success.getAttribute("aria-pressed")).toBe("false")
  })
})
