import { cleanup, fireEvent, screen } from "@testing-library/react"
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
})
