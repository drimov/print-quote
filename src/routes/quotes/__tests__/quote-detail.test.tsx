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

// The summary column; the bar below `lg` repeats its main action.
const summary = () => within(screen.getByRole("complementary"))

afterEach(cleanup)

describe("QuoteDetailScreen", () => {
  it("gives a one-off piece the default minutes of the settings", () => {
    // Defaults: 3 min removal, 5 min finishing, 2 min inspection, per piece.
    const perPiece = {
      "Retrait et supports": 3,
      Finition: 5,
      "Contrôle qualité": 2
    }
    let checked = 0
    for (const detail of Object.values(quoteDetails)) {
      for (const line of detail.lines) {
        if (line.origin !== "Pièce ponctuelle") continue
        const group = line.laborGroups.find((g) => g.title === "À chaque pièce")
        for (const step of group?.steps ?? []) {
          const each = perPiece[step.label as keyof typeof perPiece]
          expect(
            step.minutes,
            `${detail.quoteNumber} ${line.name} ${step.label}`
          ).toBe(`${each * Number(line.quantity)} min`)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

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
    expect(
      screen.getByRole("combobox", { name: "Client" }).textContent
    ).toContain("Boutique Tactical Lyon")
    expect(
      (screen.getByRole("textbox", { name: "Objet" }) as HTMLInputElement).value
    ).toBe("Gearbox MP7 et silencieux")
    expect(
      screen.getByText("Ajustements du devis").parentElement?.textContent
    ).not.toContain("Objet")

    const column = summary()
    expect(column.getByText("1 410,23 €")).toBeTruthy()
    expect(screen.getByText("Acompte de 30 %")).toBeTruthy()
    expect(screen.queryByText("Sous-total des pièces")).toBeNull()
    expect(column.getByText("1 156,06 €")).toBeTruthy()
    expect(screen.getByText("26,43 €/h")).toBeTruthy()
    expect(screen.getByText("43 h 44")).toBeTruthy()

    expect(screen.getByText("1 156,28 €")).toBeTruthy()
    expect(screen.getByText("289,07 €")).toBeTruthy()
    expect(screen.getByText("Usure machine")).toBeTruthy()
    expect(screen.getByText("127,19 €")).toBeTruthy()

    expect(
      column.getByRole("button", { name: "Enregistrer une impression" })
    ).toBeTruthy()
    expect(column.getByRole("button", { name: "Aperçu du PDF" })).toBeTruthy()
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

    fireEvent.click(
      summary().getByRole("button", {
        name: "Envoyer au client"
      })
    )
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
        "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine.",
        { selector: "p" }
      )
    ).toBeTruthy()
    for (const name of [
      "Marquer accepté",
      "Marquer refusé",
      "Modifier",
      "Renvoyer par email"
    ]) {
      expect(summary().getByRole("button", { name })).toBeTruthy()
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
    expect(
      summary().getByRole("button", { name: "Aperçu du PDF" })
    ).toBeTruthy()
  })

  it("shows a declined quote with only the PDF preview", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261114-01")} />)

    expect(screen.getByText("Refusé")).toBeTruthy()
    expect(
      summary().getByRole("button", { name: "Aperçu du PDF" })
    ).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Marquer accepté" })).toBeNull()
  })

  it("previews the PDF without costs or margin", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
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
      summary().getByRole("button", { name: "Enregistrer une impression" })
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
  it("asks only the amount of other costs", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    expect(
      (screen.getByLabelText("Autres coûts") as HTMLInputElement).value
    ).toBe("0,00 €")
    expect(screen.queryByLabelText("Libellé des autres coûts")).toBeNull()
  })

  it("lists the labor steps read-only, grouped by when they occur", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261201-01")} />)

    const labor = within(
      screen.getByRole("region", { name: "Main-d’œuvre, par étape" })
    )
    expect(labor.queryByRole("textbox")).toBeNull()
    expect(
      labor.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)
    ).toEqual(["Une fois par lot", "À chaque plateau", "À chaque pièce"])
    expect(labor.getByText("Finition")).toBeTruthy()
    expect(labor.queryByText(/\(par /)).toBeNull()
    expect(labor.getByText("3 h 20 à 30 €/h")).toBeTruthy()
    expect(labor.getByText("40 min à 60 €/h")).toBeTruthy()
  })

  it("says where to change the minutes of a catalog product", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261201-01")} />)

    expect(
      screen.getByText("Minutes du produit, à modifier dans Produits.")
    ).toBeTruthy()
  })

  it("types the minutes of a one-off piece on a draft, step by step", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261128-01")} />)

    const labor = within(
      screen.getByRole("region", { name: "Main-d’œuvre, par étape" })
    )
    expect(
      labor.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)
    ).toEqual(["Une fois par lot", "À chaque plateau", "À chaque pièce"])
    expect(
      (labor.getByLabelText("Design et réparation") as HTMLInputElement).value
    ).toBe("20 min")
    expect(
      (labor.getByLabelText("Contrôle qualité") as HTMLInputElement).value
    ).toBe("1 min")
    expect(labor.getByText("10,00 €")).toBeTruthy()
    expect(
      labor.getByText(
        "Minutes de cette pièce ponctuelle, par lot, par plateau ou par pièce ; le taux vient des Réglages."
      )
    ).toBeTruthy()
    expect(
      labor.queryByText("Minutes du produit, à modifier dans Produits.")
    ).toBeNull()
  })

  it("leaves out a labor group without steps", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    const labor = within(
      screen.getByRole("region", { name: "Main-d’œuvre, par étape" })
    )
    expect(labor.getByText("Préparation dans le slicer")).toBeTruthy()
    expect(labor.queryByText("Design et réparation")).toBeNull()
  })

  it("sums the quote up in a bar with its main action and its warning", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261201-01")} />)

    const bar = within(screen.getByRole("region", { name: "Résumé du devis" }))
    expect(bar.getByText("Total HT")).toBeTruthy()
    expect(bar.getByText("520,07 €")).toBeTruthy()
    expect(bar.getByText("Bénéfice net")).toBeTruthy()
    expect(bar.getByText("171,62 € · 33 %")).toBeTruthy()
    const stock =
      "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine."
    fireEvent.click(bar.getByRole("button", { name: stock }))
    expect(
      await screen.findByText(stock, {
        selector: "[data-slot=popover-content]"
      })
    ).toBeTruthy()
    expect(bar.getByRole("button", { name: "Marquer accepté" })).toBeTruthy()
  })

  it("warns in the bar that a draft must be recalculated", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261208-01")} />)

    const bar = within(screen.getByRole("region", { name: "Résumé du devis" }))
    const warning = "Réglages modifiés depuis le calcul : à recalculer."
    fireEvent.click(bar.getByRole("button", { name: warning }))
    expect(
      await screen.findByText(warning, {
        selector: "[data-slot=popover-content]"
      })
    ).toBeTruthy()

    fireEvent.click(bar.getByRole("button", { name: "Envoyer au client" }))
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })

  it("shows no warning in the bar of a quote without issue", async () => {
    await renderScreen(<QuoteDetailScreen quote={quote("D-20261202-01")} />)

    const bar = within(screen.getByRole("region", { name: "Résumé du devis" }))
    expect(bar.queryByTitle(/./)).toBeNull()
  })
})
