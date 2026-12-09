import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"

afterEach(cleanup)

describe("SettingsScreen", () => {
  it("shows every group with its fields, note and legal notice", async () => {
    await renderScreen(<SettingsScreen {...settingsFixture} />)

    expect(screen.getByRole("heading", { name: "Réglages" })).toBeTruthy()
    expect(
      screen.getByText(/Un réglage enregistré s’applique aux nouveaux devis/)
    ).toBeTruthy()
    expect(
      screen.getByRole("heading", { name: "En-tête du devis PDF" })
    ).toBeTruthy()
    expect((screen.getByLabelText("SIRET") as HTMLInputElement).value).toBe(
      "[000 000 000 00000]"
    )
    expect(
      (screen.getByLabelText("Prix du kWh") as HTMLInputElement).value
    ).toBe("0,1948 €")
    expect(
      screen.getByText(
        "Soit 1,40 € ajoutés par heure d’impression (280,50 € ÷ 200 h)."
      )
    ).toBeTruthy()
    expect(
      (screen.getByLabelText("Mentions légales du PDF") as HTMLTextAreaElement)
        .value
    ).toMatch(/^Devis valable 30 jours/)
    expect(screen.getAllByRole("button", { name: "Enregistrer" })).toHaveLength(
      8
    )
  })

  it("switches the print time rounding locally", async () => {
    await renderScreen(<SettingsScreen {...settingsFixture} />)

    const exact = screen.getByRole("button", { name: "Temps exact" })
    const rounded = screen.getByRole("button", {
      name: "Arrondi à l’heure supérieure"
    })
    expect(exact.getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(rounded)
    expect(rounded.getAttribute("aria-pressed")).toBe("true")
    expect(exact.getAttribute("aria-pressed")).toBe("false")
  })
  it("sets the minutes and the rate of each labor step, grouped by when it occurs", async () => {
    await renderScreen(<SettingsScreen {...settingsFixture} />)

    const panel = screen.getByRole("heading", {
      name: "Main-d’œuvre par étape"
    }).parentElement
    if (!panel) throw new Error("Missing labor panel")
    const labor = within(panel)
    expect(labor.getByText("Minutes")).toBeTruthy()
    expect(labor.getByText("Taux")).toBeTruthy()
    expect(
      labor.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    ).toEqual(["Une fois par lot", "À chaque plateau", "À chaque pièce"])
    const steps = [
      ["Design et réparation", "0 min", "30 €/h"],
      ["Préparation dans le slicer", "10 min", "30 €/h"],
      ["Lancement", "5 min", "30 €/h"],
      ["Retrait et supports", "3 min", "30 €/h"],
      ["Finition", "5 min", "30 €/h"],
      ["Contrôle qualité", "2 min", "60 €/h"]
    ]
    for (const [label, minutes, rate] of steps) {
      expect((labor.getByLabelText(label) as HTMLInputElement).value).toBe(
        minutes
      )
      expect(
        (labor.getByLabelText(`Taux, ${label}`) as HTMLInputElement).value
      ).toBe(rate)
    }
    expect(
      labor.getByText(
        "Les minutes servent pour une pièce ponctuelle ; un produit du catalogue a les siennes."
      )
    ).toBeTruthy()
    expect(labor.queryByText(/\(par /)).toBeNull()
  })
})
