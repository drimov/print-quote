import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { resetPrintsFake } from "@/data/prints.repository.fake"
import { resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { DashboardScreen } from "@/routes/(dashboard)/-components/dashboard-screen"
import {
  dashboardAt,
  dashboardPrinter,
  dashboardSettings,
  dashboardSpool,
  dashboardWearPart,
  decidedQuote,
  draftQuote,
  line,
  monthPrint,
  sentQuote
} from "@/services/__tests__/dashboard-fixtures"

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
  "@/data/prints.repository",
  () => import("@/data/prints.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

// The dashboard is opened on 8 December 2026, in Paris.
const now = "2026-12-08T10:00:00Z"

// Testing Library collapses the narrow no-break space of amounts into a plain space.
const normalized = (text: string) => text.replaceAll(/\s+/g, " ").trim()

let garage: number

beforeEach(async () => {
  resetQuotesFake()
  resetClientsFake()
  resetPrintsFake()
  resetPrintersFake()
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

const panel = (title: string) =>
  within(
    screen.getByRole("heading", { name: title }).parentElement as HTMLElement
  )

const row = (title: string, label: string) =>
  normalized(panel(title).getByText(label).parentElement?.textContent ?? "")

describe("DashboardScreen, workshop and quotes to follow", () => {
  it("shows the print hours, the filament and the failed prints of the month", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    resetPrintsFake([
      monthPrint("2026-12-02", { id: 1, minutes: 2460, grams: 980 }),
      monthPrint("2026-12-03", {
        id: 2,
        minutes: 30,
        grams: 40,
        failed: true,
        costCents: 180
      }),
      monthPrint("2026-12-04", {
        id: 3,
        minutes: 30,
        grams: 20,
        failed: true,
        costCents: 132
      })
    ])
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(row("Atelier ce mois-ci", "Heures d’impression")).toBe(
      "Heures d’impression42 h"
    )
    expect(row("Atelier ce mois-ci", "Filament consommé")).toBe(
      "Filament consommé1 040 g"
    )
    expect(row("Atelier ce mois-ci", "Impressions ratées")).toBe(
      "Impressions ratées2 · 3,12 €"
    )
  })

  it("lists the quotes to follow with their note, total and status, each opening its quote", async () => {
    await decidedQuote(garage, "2026-12-01T09:00:00Z")
    await draftQuote(garage, "2026-11-28", { lines: [line(3564, 50)] })
    // Valid until 10 December: in 2 days.
    await sentQuote(garage, "2026-11-10", "2026-11-10T10:00:00Z")
    // 1 500 g of the orange spool, which holds 1 000 g.
    const big = line(1000, 50)
    big.filamentHundredthsGrams = 150000
    await sentQuote(garage, "2026-12-01", "2026-12-01T10:00:00Z", {
      lines: [big]
    })
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    const links = panel("Devis à suivre").getAllByRole("link")
    expect(links.map((link) => normalized(link.textContent ?? ""))).toEqual([
      "D-20261128-01Brouillon à terminer et envoyer71,28 €Brouillon",
      "D-20261110-01Sans réponse depuis 28 jours, expire le 10 déc.20,00 €Envoyé",
      "D-20261201-02Envoyé le 1 déc., stock de PETG Prusament orange insuffisant20,00 €Envoyé"
    ])
    expect(links[0]?.getAttribute("href")).toBe("/quotes/D-20261128-01")
  })

  it("links to the quotes when more are to follow than shown", async () => {
    for (const day of ["01", "02", "03", "04", "05", "06"])
      await draftQuote(garage, `2026-11-${day}`)
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    const more = panel("Devis à suivre").getByRole("link", {
      name: "Voir les 6 devis à suivre"
    })
    expect(more.getAttribute("href")).toBe("/quotes")
  })

  it("says when no quote is to follow", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    expect(
      panel("Devis à suivre").getByText("Aucun devis à suivre.")
    ).toBeTruthy()
  })

  it("counts the spools to rebuy, opening the stock, and alerts each wear part to change, opening the printers", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    resetSpoolsFake([
      dashboardSpool(),
      dashboardSpool({ id: 2, colorName: "noir", netWeightGrams: 100 })
    ])
    resetPrintersFake(
      [dashboardPrinter("Voron 2.4 350")],
      [
        dashboardWearPart(1, "Buse", 455, 480),
        dashboardWearPart(1, "Courroies", 3010, 3000)
      ]
    )
    await renderScreen(<DashboardScreen {...await dashboardAt(now)} />)

    const spools = panel("Atelier ce mois-ci").getByRole("link", {
      name: /^Bobines à racheter/
    })
    expect(normalized(spools.textContent ?? "")).toBe("Bobines à racheter1")
    expect(spools.getAttribute("href")).toBe("/spools")
    const alerts = panel("Atelier ce mois-ci").getAllByRole("link", {
      name: /^Voron 2\.4 350/
    })
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      "Voron 2.4 350 : Courroies à changer, durée de vie dépassée",
      "Voron 2.4 350 : Buse à changer dans environ 25 h"
    ])
    expect(alerts[0]?.getAttribute("href")).toBe("/printers")
  })
})
