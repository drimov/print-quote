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
  it("sets the rate of each labor step, grouped by when it occurs", async () => {
    await renderScreen(<SettingsScreen {...settingsFixture} />)

    const panel = screen.getByRole("heading", {
      name: "Taux de main-d’œuvre par étape"
    }).parentElement
    if (!panel) throw new Error("Missing labor panel")
    const labor = within(panel)
    expect(labor.queryByText("Minutes")).toBeNull()
    expect(
      labor.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    ).toEqual(["Une fois par lot", "À chaque plateau", "À chaque pièce"])
    const rates = [
      ["Design et réparation", "30 €/h"],
      ["Préparation dans le slicer", "30 €/h"],
      ["Lancement", "30 €/h"],
      ["Retrait et supports", "30 €/h"],
      ["Finition", "30 €/h"],
      ["Contrôle qualité", "60 €/h"]
    ]
    for (const [label, rate] of rates) {
      expect((labor.getByLabelText(label) as HTMLInputElement).value).toBe(rate)
    }
    expect(labor.getAllByRole("textbox")).toHaveLength(6)
    expect(
      labor.getByText(
        "Taux horaire de chaque étape. Les minutes se règlent sur chaque produit, ou sur la pièce ponctuelle d’un devis."
      )
    ).toBeTruthy()
  })

  it("picks the currency and the time zone in lists", async () => {
    await renderScreen(<SettingsScreen {...settingsFixture} />)

    expect(screen.getByLabelText("Devise").textContent).toContain("Euro (€)")
    expect(screen.getByLabelText("Fuseau horaire").textContent).toContain(
      "Europe/Paris"
    )
    expect(screen.getByLabelText("Devise").tagName).not.toBe("INPUT")
  })
})
