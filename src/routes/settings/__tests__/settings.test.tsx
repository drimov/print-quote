import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  fakeSettingsRow,
  resetSettingsFake
} from "@/data/settings.repository.fake"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"
import {
  getFixedCosts,
  saveFixedCosts,
  type FixedCostsInput
} from "@/services/settings.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const example: FixedCostsInput = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 200 * 60
}

const save = vi.fn((input: FixedCostsInput) => run(saveFixedCosts(input)))

async function renderSettings() {
  const fixedCosts = await run(getFixedCosts)
  return renderScreen(
    <>
      <SettingsScreen
        {...settingsFixture}
        fixedCosts={fixedCosts}
        saveFixedCosts={save}
      />
    </>
  )
}

beforeEach(() => {
  resetSettingsFake(example)
  save.mockClear()
  vi.spyOn(toast, "success").mockClear()
})
afterEach(cleanup)

describe("SettingsScreen", () => {
  it("shows every group with its fields, note and legal notice", async () => {
    await renderSettings()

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
    await renderSettings()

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
    await renderSettings()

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
    await renderSettings()

    expect(screen.getByLabelText("Devise").textContent).toContain("Euro (€)")
    expect(screen.getByLabelText("Fuseau horaire").textContent).toContain(
      "Europe/Paris"
    )
    expect(screen.getByLabelText("Devise").tagName).not.toBe("INPUT")
  })

  describe("fixed costs of the workshop", () => {
    const panel = () => {
      const heading = screen.getByRole("heading", {
        name: "Frais fixes de l’atelier, par mois"
      })
      if (!heading.parentElement) throw new Error("Missing fixed costs panel")
      return within(heading.parentElement)
    }

    it("shows the saved fixed costs and their cost per print hour", async () => {
      await renderSettings()

      expect(
        (panel().getByLabelText("Loyer, part de l’atelier") as HTMLInputElement)
          .value
      ).toBe("150,00 €")
      expect(
        (
          panel().getByLabelText(
            "Heures d’impression par mois"
          ) as HTMLInputElement
        ).value
      ).toBe("200 h")
      expect(
        panel().getByText(
          "Soit 1,40 € ajoutés par heure d’impression (280,50 € ÷ 200 h)."
        )
      ).toBeTruthy()
    })

    it("invites to fill them in before the first save", async () => {
      resetSettingsFake()
      await renderSettings()

      expect(
        (panel().getByLabelText("Loyer, part de l’atelier") as HTMLInputElement)
          .value
      ).toBe("")
      expect(panel().queryByText(/^Soit /)).toBeNull()
      expect(
        panel().getByText(
          "Renseignez vos frais fixes : chaque heure d’impression en portera sa part."
        )
      ).toBeTruthy()
    })

    it("saves only this group, then confirms", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Loyer, part de l’atelier"), {
        target: { value: "180,50" }
      })
      fireEvent.change(panel().getByLabelText("Heures d’impression par mois"), {
        target: { value: "150 h 30" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Frais fixes enregistrés.")
      )
      expect(save).toHaveBeenCalledWith({
        ...example,
        rentCents: 18050,
        printMinutesPerMonth: 150 * 60 + 30
      })
      expect(fakeSettingsRow()).toEqual({
        ...example,
        rentCents: 18050,
        printMinutesPerMonth: 150 * 60 + 30
      })
    })

    it("refuses a negative fixed cost without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Charges"), {
        target: { value: "-5" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Un frais fixe vaut 0 ou plus.")
      ).toBeTruthy()
      expect(save).not.toHaveBeenCalled()
    })

    it("refuses less than 1 hour of printing a month without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Heures d’impression par mois"), {
        target: { value: "0 h 45" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Au moins 1 heure d’impression par mois.")
      ).toBeTruthy()
      expect(save).not.toHaveBeenCalled()
    })
  })
})
