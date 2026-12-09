import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { useState } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { Button } from "@/components/ui/button"
import {
  electricityExample,
  failureRatesExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import {
  fakeSettingsRow,
  resetSettingsFake
} from "@/data/settings.repository.fake"
import { labels } from "@/lib/labels"
import { CurrencyProvider } from "@/routes/-components/currency"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import {
  logoFile,
  pngLogoBytes,
  pngLogoDataUrl,
  pngOfSize,
  svgLogoBytes
} from "@/services/__tests__/logo-fixtures"
import {
  getCompanyLogo,
  getFixedCosts,
  getProductionCosts,
  getQuoteSettings,
  removeCompanyLogo,
  saveCompanyLogo,
  saveCurrencyAndTimeZone,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveQuoteDefaults,
  saveQuoteHeader,
  saveWearFactors,
  type FixedCostsInput
} from "@/services/settings.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import {
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"
import { decodeFileUpload } from "@/services/upload.validator"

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

const quoteSaves = {
  header: vi.fn((input: Parameters<typeof saveQuoteHeader>[0]) =>
    run(saveQuoteHeader(input))
  ),
  defaults: vi.fn((input: Parameters<typeof saveQuoteDefaults>[0]) =>
    run(saveQuoteDefaults(input))
  ),
  currencyAndTimeZone: vi.fn(
    (input: Parameters<typeof saveCurrencyAndTimeZone>[0]) =>
      run(saveCurrencyAndTimeZone(input))
  ),
  logo: vi.fn((form: FormData) =>
    runResult(saveCompanyLogo(decodeFileUpload(form)))
  ),
  removeLogo: vi.fn(() => run(removeCompanyLogo))
}

// The screen as the app shows it, under the currency of the settings.
async function renderSettings(currency = "EUR") {
  const fixedCosts = await run(getFixedCosts)
  const production = await run(getProductionCosts)
  const quoteSettings = await run(getQuoteSettings)
  const companyLogo = await run(getCompanyLogo)
  return renderScreen(
    <CurrencyProvider currency={currency}>
      <SettingsScreen
        fixedCosts={fixedCosts}
        saveFixedCosts={save}
        productionCosts={production}
        saveProductionCosts={saves}
        quoteSettings={quoteSettings}
        companyLogo={companyLogo}
        saveQuoteSettings={quoteSaves}
      />
    </CurrencyProvider>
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
  resetSettingsFake({
    ...example,
    ...productionCosts,
    ...quoteHeaderExample,
    ...quoteDefaultsExample
  })
  save.mockClear()
  for (const fn of Object.values(saves)) fn.mockClear()
  for (const fn of Object.values(quoteSaves)) fn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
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
      "123 456 789 00012"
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

  it("gives every panel a distinct key when no production cost group is saved yet", async () => {
    resetSettingsFake({})
    const errors = vi.spyOn(console, "error").mockImplementation(() => {})

    await renderSettings()

    const duplicates = errors.mock.calls.filter((call) =>
      String(call[0]).includes("same key")
    )
    errors.mockRestore()
    expect(duplicates).toEqual([])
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
        ...quoteHeaderExample,
        ...quoteDefaultsExample,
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

  describe("PDF header", () => {
    const panel = () => groupPanel("En-tête du devis PDF")

    it("shows the saved header", async () => {
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Nom"))).toBe(
        "Atelier Dupont 3D"
      )
      expect(inputValue(panel().getByLabelText("Email d’envoi"))).toBe(
        "devis@atelier-dupont.fr"
      )
    })

    it("leaves the header empty before the first save", async () => {
      resetSettingsFake()
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Nom"))).toBe("")
    })

    it("saves only the header, an empty field as none, then confirms", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Nom"), {
        target: { value: "  Atelier Martin  " }
      })
      fireEvent.change(panel().getByLabelText("Téléphone"), {
        target: { value: "" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("En-tête enregistré.")
      )
      expect(quoteSaves.header).toHaveBeenCalledWith({
        ...quoteHeaderExample,
        companyName: "Atelier Martin",
        companyPhone: null
      })
      expect(save).not.toHaveBeenCalled()
      expect(fakeSettingsRow()?.companyName).toBe("Atelier Martin")
    })

    it("refuses a SIRET that is not 14 digits without saving", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("SIRET"), {
        target: { value: "123" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(
        await panel().findByText("Le SIRET compte 14 chiffres.")
      ).toBeTruthy()
      expect(quoteSaves.header).not.toHaveBeenCalled()
    })
  })

  describe("PDF header logo", () => {
    const panel = () => groupPanel("En-tête du devis PDF")
    const choose = (file: File) =>
      fireEvent.change(panel().getByLabelText("Logo"), {
        target: { files: [file] }
      })

    it("offers to choose a PNG or JPEG logo when there is none", async () => {
      await renderSettings()

      expect(panel().getByText("Aucun logo.")).toBeTruthy()
      expect(panel().getByLabelText("Logo").getAttribute("accept")).toBe(
        "image/png,image/jpeg"
      )
      expect(
        panel().getByRole("button", { name: "Choisir un logo" })
      ).toBeTruthy()
      expect(
        panel().queryByRole("button", { name: "Retirer le logo" })
      ).toBeNull()
    })

    it("shows the saved logo, to replace or remove", async () => {
      await runResult(saveCompanyLogo(logoFile(pngLogoBytes, "logo.png")))
      await renderSettings()

      expect(
        panel().getByRole("img", { name: "Logo" }).getAttribute("src")
      ).toBe(pngLogoDataUrl)
      expect(
        panel().getByRole("button", { name: "Remplacer le logo" })
      ).toBeTruthy()
      expect(
        panel().getByRole("button", { name: "Retirer le logo" })
      ).toBeTruthy()
    })

    it("uploads the chosen PNG, then confirms", async () => {
      await renderSettings()

      choose(logoFile(pngLogoBytes, "logo.png", "image/png"))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Logo enregistré.")
      )
      expect(quoteSaves.logo).toHaveBeenCalledTimes(1)
      expect(fakeSettingsRow()?.companyLogoMimeType).toBe("image/png")
    })

    it("refuses a logo over 1 Mo before sending it", async () => {
      await renderSettings()

      choose(pngOfSize(1024 * 1024 + 1))

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(labels.errors.LogoTooLarge)
      )
      expect(quoteSaves.logo).not.toHaveBeenCalled()
    })

    it("shows the error of a file the server refuses, such as an SVG", async () => {
      await renderSettings()

      choose(logoFile(svgLogoBytes, "logo.png", "image/png"))

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(labels.errors.UnsupportedLogo)
      )
      expect(fakeSettingsRow()?.companyLogoMimeType).toBeUndefined()
    })

    it("removes the logo, then confirms", async () => {
      await runResult(saveCompanyLogo(logoFile(pngLogoBytes, "logo.png")))
      await renderSettings()

      fireEvent.click(panel().getByRole("button", { name: "Retirer le logo" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith("Logo retiré.")
      )
      expect(fakeSettingsRow()?.companyLogo).toBeNull()
    })
  })

  describe("defaults of a new quote", () => {
    const panel = () => groupPanel("Par défaut sur un nouveau devis")

    async function refused(label: string, value: string, message: string) {
      await renderSettings()

      fireEvent.change(panel().getByLabelText(label), { target: { value } })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      expect(await panel().findByText(message)).toBeTruthy()
      expect(quoteSaves.defaults).not.toHaveBeenCalled()
    }

    it("shows the saved defaults", async () => {
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Prix minimum"))).toBe("20,00 €")
      expect(inputValue(panel().getByLabelText("Acompte"))).toBe("40 %")
      expect(inputValue(panel().getByLabelText("Validité"))).toBe("60 jours")
      expect(inputValue(panel().getByLabelText("Délai de réalisation"))).toBe(
        "5 jours ouvrés"
      )
    })

    it("starts with a 30-day validity and empty fields before the first save", async () => {
      resetSettingsFake()
      await renderSettings()

      expect(inputValue(panel().getByLabelText("Validité"))).toBe("30 jours")
      expect(inputValue(panel().getByLabelText("Prix minimum"))).toBe("")
      expect(
        inputValue(panel().getByLabelText("Mentions légales du PDF"))
      ).toBe("")
    })

    it("saves only the defaults, then confirms", async () => {
      await renderSettings()

      fireEvent.change(panel().getByLabelText("Validité"), {
        target: { value: "45" }
      })
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Valeurs par défaut enregistrées."
        )
      )
      expect(quoteSaves.defaults).toHaveBeenCalledWith({
        ...quoteDefaultsExample,
        validityDays: 45
      })
      expect(fakeSettingsRow()?.validityDays).toBe(45)
    })

    it("refuses a validity of 366 days without saving", () =>
      refused("Validité", "366", "La validité va de 1 à 365 jours."))

    it("refuses a validity of 0 days without saving", () =>
      refused("Validité", "0", "La validité va de 1 à 365 jours."))

    it("refuses a lead time of 366 business days without saving", () =>
      refused(
        "Délai de réalisation",
        "366",
        "Le délai de réalisation va de 0 à 365 jours ouvrés."
      ))

    it("refuses legal notices of more than 2 000 characters without saving", () =>
      refused(
        "Mentions légales du PDF",
        "a".repeat(2001),
        "Les mentions légales font 2 000 caractères au plus."
      ))

    it("refuses a negative minimum price without saving", () =>
      refused("Prix minimum", "-1", "Le prix minimum vaut 0 ou plus."))
  })

  describe("currency and time zone", () => {
    const panel = () => groupPanel("Devise et fuseau horaire")

    it("shows the euro and Europe/Paris before any choice, from the full list of time zones", async () => {
      resetSettingsFake()
      await renderSettings()

      expect(panel().getByLabelText("Devise").textContent).toContain("Euro (€)")
      expect(panel().getByLabelText("Fuseau horaire").textContent).toContain(
        "Europe/Paris"
      )
      fireEvent.click(panel().getByLabelText("Fuseau horaire"))
      expect(await screen.findAllByRole("option")).toHaveLength(
        Intl.supportedValuesOf("timeZone").length
      )
    })

    it("offers the full list of currencies", async () => {
      await renderSettings()

      fireEvent.click(panel().getByLabelText("Devise"))
      expect(await screen.findAllByRole("option")).toHaveLength(
        Intl.supportedValuesOf("currency").length
      )
    })

    it("saves the currency chosen, then confirms", async () => {
      await renderSettings()

      fireEvent.click(panel().getByLabelText("Devise"))
      const swissFranc = await screen.findByRole("option", {
        name: "Franc suisse (CHF)"
      })
      // A mouse click on a list item starts with its pointer down.
      fireEvent.pointerDown(swissFranc)
      fireEvent.click(swissFranc)
      fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          "Devise et fuseau horaire enregistrés."
        )
      )
      expect(quoteSaves.currencyAndTimeZone).toHaveBeenCalledWith({
        currency: "CHF",
        timeZone: "Europe/Paris"
      })
    })
  })

  it("shows the amounts in the currency of the settings", async () => {
    await renderSettings("CHF")

    expect(
      inputValue(
        groupPanel("Frais fixes de l’atelier, par mois").getByLabelText(
          "Loyer, part de l’atelier"
        )
      )
    ).toBe("150,00 CHF")
    expect(
      screen.getByText(
        "Soit 1,40 CHF ajoutés par heure d’impression (280,50 CHF ÷ 200 h)."
      )
    ).toBeTruthy()
    expect(inputValue(screen.getByLabelText("Finition"))).toBe("30,00 CHF/h")
    expect(inputValue(screen.getByLabelText("Prix du kWh"))).toBe("0,1948 CHF")
    expect(inputValue(screen.getByLabelText("Prix minimum"))).toBe("20,00 CHF")
  })
  it("gives the examples of invalid amounts in the currency of the settings", async () => {
    await renderSettings("CHF")

    fireEvent.change(
      groupPanel("Frais fixes de l’atelier, par mois").getByLabelText(
        "Loyer, part de l’atelier"
      ),
      { target: { value: "x" } }
    )
    fireEvent.change(screen.getByLabelText("Finition"), {
      target: { value: "x" }
    })
    fireEvent.change(screen.getByLabelText("Prix du kWh"), {
      target: { value: "x" }
    })
    fireEvent.change(screen.getByLabelText("Prix minimum"), {
      target: { value: "x" }
    })
    for (const button of screen.getAllByRole("button", {
      name: "Enregistrer"
    }))
      fireEvent.click(button)

    expect(
      await screen.findByText("Montant invalide, par exemple 150,00 CHF.")
    ).toBeTruthy()
    expect(
      screen.getByText("Taux invalide, par exemple 30,00 CHF/h.")
    ).toBeTruthy()
    expect(
      screen.getByText("Prix invalide, par exemple 0,1948 CHF.")
    ).toBeTruthy()
    expect(
      screen.getByText("Montant invalide, par exemple 0,10 CHF.")
    ).toBeTruthy()
  })
  it("shows the amounts in the new currency once it changes", async () => {
    const fixedCosts = await run(getFixedCosts)
    const production = await run(getProductionCosts)
    const quoteSettings = await run(getQuoteSettings)
    function Switchable() {
      const [currency, setCurrency] = useState("EUR")
      return (
        <CurrencyProvider currency={currency}>
          <Button type="button" onClick={() => setCurrency("CHF")}>
            switch
          </Button>
          <SettingsScreen
            fixedCosts={fixedCosts}
            saveFixedCosts={save}
            productionCosts={production}
            saveProductionCosts={saves}
            quoteSettings={quoteSettings}
            companyLogo={null}
            saveQuoteSettings={quoteSaves}
          />
        </CurrencyProvider>
      )
    }
    await renderScreen(<Switchable />)
    expect(inputValue(screen.getByLabelText("Prix du kWh"))).toBe("0,1948 €")

    fireEvent.click(screen.getByRole("button", { name: "switch" }))

    expect(inputValue(screen.getByLabelText("Prix du kWh"))).toBe("0,1948 CHF")
    expect(inputValue(screen.getByLabelText("Prix minimum"))).toBe("20,00 CHF")
  })
})
