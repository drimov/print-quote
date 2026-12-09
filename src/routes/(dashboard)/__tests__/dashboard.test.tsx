import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { addProduct, resetProductsFake } from "@/data/products.repository.fake"
import { resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { DashboardScreen } from "@/routes/(dashboard)/-components/dashboard-screen"
import {
  dashboardAt,
  dashboardSettings,
  dashboardSpool,
  decidedQuote,
  line
} from "@/services/__tests__/dashboard-fixtures"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"

vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/prints.repository",
  () => import("@/data/prints.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

// The dashboard is opened on 15 December 2026, in Paris.
const now = "2026-12-15T10:00:00Z"

// Testing Library collapses the narrow no-break space of amounts into a plain space.
const normalized = (text: string) => text.replaceAll(/\s+/g, " ")

let garage: number

beforeEach(async () => {
  resetQuotesFake()
  resetClientsFake()
  resetProductsFake()
  resetSlicedFilesFake()
  resetSpoolsFake([dashboardSpool()])
  resetSettingsFake(dashboardSettings())
  garage = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: null
    })
  )
})

afterEach(cleanup)

const indicator = (label: string) => {
  const tile = screen.getByText(label, { selector: "p" }).parentElement
  if (!tile) throw new Error(`Missing indicator ${label}`)
  return normalized(tile.textContent ?? "")
}

describe("DashboardScreen", () => {
  it("shows the month compared to the previous one, with its four indicators", async () => {
    // November: 20 € for 10 € in 1 h. December: twice that.
    await decidedQuote(garage, "2026-11-20T10:00:00Z")
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await decidedQuote(garage, "2026-12-02T10:00:00Z")
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Tableau de bord" })
    ).toBeTruthy()
    expect(screen.getByText("Décembre 2026, comparé à novembre")).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Nouveau devis" })).toHaveLength(
      1
    )
    expect(indicator("Chiffre d’affaires accepté")).toBe(
      "Chiffre d’affaires accepté40,00 €+ 100 % (20,00 € en novembre)"
    )
    expect(indicator("Bénéfice net")).toBe(
      "Bénéfice net20,00 €10,00 € en novembre"
    )
    expect(indicator("Marge réelle")).toBe("Marge réelle50 %50 % en novembre")
    expect(indicator("Gain horaire réel")).toBe(
      "Gain horaire réel10,00 €/h10,00 €/h en novembre"
    )
  })

  it("shows a dash for a margin or hourly earnings without revenue or time, and no change without a previous revenue", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(indicator("Chiffre d’affaires accepté")).toBe(
      "Chiffre d’affaires accepté20,00 €0,00 € en novembre"
    )
    expect(indicator("Marge réelle")).toBe("Marge réelle50 %— en novembre")
    expect(indicator("Gain horaire réel")).toBe(
      "Gain horaire réel10,00 €/h— en novembre"
    )
  })

  it("gives each month of the chart its revenue and net profit", async () => {
    await decidedQuote(garage, "2026-11-20T10:00:00Z", {
      lines: [line(3000, 25)]
    })
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(
      screen.getByRole("heading", { name: "12 derniers mois" })
    ).toBeTruthy()
    const chart = within(
      screen.getByRole("figure", {
        name: "Chiffre d’affaires et bénéfice net par mois, de janvier à décembre 2026"
      })
    )
    expect(
      chart.getByLabelText(
        "Novembre 2026 : chiffre d’affaires 40,00 €, bénéfice net 10,00 €"
      )
    ).toBeTruthy()
    expect(
      chart.getByLabelText(
        "Décembre 2026 : chiffre d’affaires 0,00 €, bénéfice net 0,00 €"
      )
    ).toBeTruthy()
    expect(chart.getAllByRole("generic", { name: /2026 :/ })).toHaveLength(12)
  })

  it("ranks the products and the clients that brought in the most", async () => {
    const file = await run(addSlicedFile(sampleValues))
    const gearbox = await run(
      addProduct({
        name: "Gearbox MP7",
        slicedFileId: file.id,
        designMinutes: 0,
        slicerMinutes: 0,
        launchMinutes: 0,
        removalMinutes: 0,
        finishingMinutes: 0,
        qualityMinutes: 0,
        realMarginPercent: 50
      })
    )
    await decidedQuote(garage, "2026-12-01T10:00:00Z", {
      lines: [line(13472, 50, { productId: gearbox })]
    })
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    const products = within(
      screen.getByRole("heading", { name: "Produits qui rapportent le plus" })
        .parentElement as HTMLElement
    )
    expect(
      normalized(
        products.getByText("Gearbox MP7").parentElement?.textContent ?? ""
      )
    ).toBe("Gearbox MP7269,44 €")
    const clients = within(
      screen.getByRole("heading", { name: "Meilleurs clients" })
        .parentElement as HTMLElement
    )
    expect(clients.getByText("Garage Moreau")).toBeTruthy()
    expect(clients.getByText("269,44 €")).toBeTruthy()
  })

  it("invites to create a first quote when there is no data", async () => {
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(screen.getByText("Décembre 2026, comparé à novembre")).toBeTruthy()
    expect(
      screen.getByRole("heading", { name: "Aucun devis pour l’instant" })
    ).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Nouveau devis" })).toHaveLength(
      2
    )
    expect(screen.queryByText("12 derniers mois")).toBeNull()
  })
})
