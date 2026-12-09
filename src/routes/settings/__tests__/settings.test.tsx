import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  electricityExample,
  failureRatesExample,
  laborRatesExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import {
  fakeSettingsRow,
  resetSettingsFake
} from "@/data/settings.repository.fake"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"
import {
  getFixedCosts,
  getProductionCosts,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveWearFactors,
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

const productionCosts = {
  ...laborRatesExample,
  ...electricityExample,
  ...failureRatesExample,
  ...wearFactorsExample,
  roundPrintTimeUp: false
}

const save = vi.fn((input: FixedCostsInput) => run(saveFixedCosts(input)))
const saves = {
  laborRates: vi.fn((input: Parameters<typeof saveLaborRates>[0]) =>
    run(saveLaborRates(input))
  ),
  electricity: vi.fn((input: Parameters<typeof saveElectricity>[0]) =>
    run(saveElectricity(input))
  ),
  failureRates: vi.fn((input: Parameters<typeof saveFailureRates>[0]) =>
    run(saveFailureRates(input))
  ),
  wearFactors: vi.fn((input: Parameters<typeof saveWearFactors>[0]) =>
    run(saveWearFactors(input))
  ),
  printTimeRounding: vi.fn(
    (input: Parameters<typeof savePrintTimeRounding>[0]) =>
      run(savePrintTimeRounding(input))
  )
}

async function renderSettings() {
  const fixedCosts = await run(getFixedCosts)
  const production = await run(getProductionCosts)
  return renderScreen(
    <>
      <SettingsScreen
        {...settingsFixture}
        fixedCosts={fixedCosts}
        saveFixedCosts={save}
        productionCosts={production}
        saveProductionCosts={saves}
      />
    </>
  )
}

// The panel of a settings group, found by its title.
function groupPanel(title: string) {
  const heading = screen.getByRole("heading", { name: title })
  if (!heading.parentElement) throw new Error(`Missing panel ${title}`)
  return within(heading.parentElement)
}

const inputValue = (element: HTMLElement) => (element as HTMLInputElement).value

beforeEach(() => {
  resetSettingsFake({ ...example, ...productionCosts })
  save.mockClear()
  for (const fn of Object.values(saves)) fn.mockClear()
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
      9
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
      ["Design et réparation", "30,00 €/h"],
      ["Préparation dans le slicer", "30,00 €/h"],
      ["Lancement", "30,00 €/h"],
      ["Retrait et supports", "30,00 €/h"],
      ["Finition", "30,00 €/h"],
      ["Contrôle qualité", "60,00 €/h"]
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
        ...productionCosts,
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

  describe("labor rates", () => {
    const panel = () => groupPanel("Taux de main-d’œuvre par étape")

    it("leaves the rates empty before the first save", async () => {
      resetSettingsFake()
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Finition"))).toBe("")
    })

    it("saves only the rates, then confirms", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Finition"), {
        target: { value: "35" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Taux de main-d’œuvre enregistrés."
        )
      )
      expect(saves.laborRates).toHaveBeenCalledWith({
        ...laborRatesExample,
        laborRateFinishingCents: 3500
      })
      expect(save).not.toHaveBeenCalled()
      expect(fakeSettingsRow()?.laborRateFinishingCents).toBe(3500)
    })

    it("refuses a negative hourly rate without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Lancement"), {
        target: { value: "-30" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Un taux horaire vaut 0 ou plus.")
      ).toBeTruthy()
      expect(saves.laborRates).not.toHaveBeenCalled()
    })
  })

  describe("electricity and consumables", () => {
    const panel = () => groupPanel("Électricité et consommables")

    it("keeps the 4 decimals of the kWh price", async () => {
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Prix du kWh"))).toBe("0,1948 €")
      fireEvent.change(panel().getByLabelText("Prix du kWh"), {
        target: { value: "0,2153" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Électricité et consommables enregistrés."
        )
      )
      expect(saves.electricity).toHaveBeenCalledWith({
        ...electricityExample,
        kwhPriceTenThousandths: 2153
      })
    })

    it("refuses a negative kWh price without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Prix du kWh"), {
        target: { value: "-0,10" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Le prix du kWh vaut 0 ou plus.")
      ).toBeTruthy()
      expect(saves.electricity).not.toHaveBeenCalled()
    })

    it("refuses negative consumables without saving", async () => {
      await renderSettings()

      fireEvent.change(
        panel().getByLabelText("Consommables (colle, alcool…) par heure"),
        { target: { value: "-1" } }
      )
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Les consommables valent 0 ou plus.")
      ).toBeTruthy()
      expect(saves.electricity).not.toHaveBeenCalled()
    })
  })

  describe("failed prints", () => {
    const panel = () => groupPanel("Impressions ratées, par matériau")

    it("saves the failure rate of each material", async () => {
      await renderSettings()

      expect(inputValue(panel().getByLabelText("ABS et ASA"))).toBe("8 %")
      fireEvent.change(panel().getByLabelText("PETG"), {
        target: { value: "6 %" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Taux d’échec enregistrés.")
      )
      expect(saves.failureRates).toHaveBeenCalledWith({
        ...failureRatesExample,
        failurePercentPetg: 6
      })
    })

    it("refuses a failure rate of 100 % without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("TPU"), {
        target: { value: "100" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Un taux d’échec va de 0 à 99 %.")
      ).toBeTruthy()
      expect(saves.failureRates).not.toHaveBeenCalled()
    })
  })

  describe("nozzle wear", () => {
    const panel = () => groupPanel("Usure de la buse, selon le filament")
    const materials = [
      "PLA, PETG, ABS, ASA (normale)",
      "TPU",
      "PLA-CF, PETG-CF (abrasif)",
      "Phosphorescent"
    ]

    it("shows a factor of 1 for a material without a factor entered", async () => {
      resetSettingsFake(example)
      await renderSettings()

      for (const material of materials)
        expect(inputValue(panel().getByLabelText(material))).toBe("× 1")
    })

    it("saves the factor of each material", async () => {
      await renderSettings()

      expect(inputValue(panel().getByLabelText("TPU"))).toBe("× 1,2")
      fireEvent.change(panel().getByLabelText("Phosphorescent"), {
        target: { value: "3,5" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Coefficients d’usure enregistrés."
        )
      )
      expect(saves.wearFactors).toHaveBeenCalledWith({
        ...wearFactorsExample,
        wearFactorGlowHundredths: 350
      })
    })

    it("refuses a negative factor without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("TPU"), {
        target: { value: "-1" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Un coefficient d’usure vaut 0 ou plus.")
      ).toBeTruthy()
      expect(saves.wearFactors).not.toHaveBeenCalled()
    })
  })

  describe("print time", () => {
    const panel = () => groupPanel("Temps d’impression")

    it("saves the rounding chosen, then confirms", async () => {
      await renderSettings()

      fireEvent.click(
        panel().getByRole("button", { name: "Arrondi à l’heure supérieure" })
      )
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Temps d’impression enregistré."
        )
      )
      expect(saves.printTimeRounding).toHaveBeenCalledWith({
        roundPrintTimeUp: true
      })
      expect(fakeSettingsRow()?.roundPrintTimeUp).toBe(true)
    })

    it("shows the rounding saved", async () => {
      resetSettingsFake({ roundPrintTimeUp: true })
      await renderSettings()

      expect(
        panel()
          .getByRole("button", { name: "Arrondi à l’heure supérieure" })
          .getAttribute("aria-pressed")
      ).toBe("true")
    })
  })
})
