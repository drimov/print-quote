import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { DashboardScreen } from "@/routes/(dashboard)/-components/dashboard-screen"
import {
  dashboardFixture,
  emptyDashboardFixture
} from "@/routes/(dashboard)/-components/dashboard.fixtures"

const dashboard = dashboardFixture.dashboard
if (!dashboard) throw new Error("The example dashboard fixture has data")

// Testing Library collapses the narrow no-break space of amounts into a plain space.
const normalized = (text: string) => text.replaceAll(/\s+/g, " ")

afterEach(cleanup)

describe("DashboardScreen", () => {
  it("shows the month compared to the previous one, with its four indicators", async () => {
    await renderScreen(<DashboardScreen {...dashboardFixture} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Tableau de bord" })
    ).toBeTruthy()
    expect(screen.getByText("Décembre 2026, comparé à novembre")).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Nouveau devis" })).toHaveLength(
      1
    )
    for (const kpi of [
      dashboard.revenue,
      dashboard.netProfit,
      dashboard.realMargin,
      dashboard.hourlyEarnings
    ]) {
      expect(screen.getAllByText(normalized(kpi.value)).length).toBeGreaterThan(
        0
      )
      expect(screen.getByText(normalized(kpi.previous))).toBeTruthy()
    }
    expect(screen.getByText("Chiffre d’affaires accepté")).toBeTruthy()
    expect(screen.getByText("Gain horaire réel")).toBeTruthy()
  })

  it("gives each month of the chart its revenue and net profit", async () => {
    await renderScreen(<DashboardScreen {...dashboardFixture} />)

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
        "Novembre 2026 : chiffre d’affaires 377,64 €, bénéfice net 237,27 €"
      )
    ).toBeTruthy()
    expect(chart.getAllByRole("generic", { name: /2026 :/ })).toHaveLength(12)
  })

  it("ranks products and clients, lists the quotes to follow and the workshop", async () => {
    await renderScreen(<DashboardScreen {...dashboardFixture} />)

    expect(screen.getByText("Gearbox MP7")).toBeTruthy()
    expect(
      screen.getByText(
        "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle"
      )
    ).toBeTruthy()

    const toFollow = screen.getByRole("link", { name: /D-20261110-01/ })
    expect(toFollow.getAttribute("href")).toBe("/quotes/D-20261110-01")
    expect(
      within(toFollow).getByText(
        "Sans réponse depuis 28 jours, expire le 10 déc."
      )
    ).toBeTruthy()
    expect(within(toFollow).getByText("Envoyé")).toBeTruthy()
    expect(
      within(screen.getByRole("link", { name: /D-20261128-01/ })).getByText(
        "Brouillon"
      )
    ).toBeTruthy()

    const workshop = screen.getByRole("heading", {
      name: "Atelier ce mois-ci"
    }).parentElement
    if (!workshop) throw new Error("Missing workshop panel")
    const rows = within(workshop)
    expect(rows.getByText("Heures d’impression").nextSibling?.textContent).toBe(
      "41 h"
    )
    expect(rows.getByText("Impressions ratées").nextSibling?.textContent).toBe(
      "2"
    )
    const toBuy = rows.getByRole("link", { name: /Bobines à racheter/ })
    expect(toBuy.textContent).toBe("Bobines à racheter1")
    expect(toBuy.getAttribute("href")).toBe("/spools")
    expect(
      screen
        .getByRole("link", {
          name: "Voron 2.4 350 : buse à changer dans environ 25 h"
        })
        .getAttribute("href")
    ).toBe("/printers")
  })

  it("invites to create a first quote when there is no data", async () => {
    await renderScreen(<DashboardScreen {...emptyDashboardFixture} />)

    expect(
      screen.getByRole("heading", { name: "Aucun devis pour l’instant" })
    ).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Nouveau devis" })).toHaveLength(
      2
    )
    expect(screen.queryByText("12 derniers mois")).toBeNull()
  })
})
