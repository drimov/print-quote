import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { QuotesListScreen } from "@/routes/quotes/-components/quotes-list-screen"
import {
  emptyQuotesListFixture,
  quotesListFixture
} from "@/routes/quotes/-components/quotes-list.fixtures"

afterEach(cleanup)

describe("QuotesListScreen", () => {
  it("lists every quote with its client, subject, amounts and status", async () => {
    await renderScreen(<QuotesListScreen {...quotesListFixture} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Devis" })
    ).toBeTruthy()
    expect(screen.getByRole("link", { name: "Nouveau devis" })).toBeTruthy()
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Tous",
      "Brouillons",
      "Envoyés",
      "Acceptés",
      "Refusés",
      "Annulés"
    ])

    const rows = screen.getAllByRole("link", { name: /^D-\d{8}-\d{2}/ })
    expect(rows).toHaveLength(quotesListFixture.quotesByTab.all.length)

    const accepted = screen.getByRole("link", { name: /D-20261202-01/ })
    expect(accepted.getAttribute("href")).toBe("/quotes/D-20261202-01")
    const row = within(accepted)
    expect(row.getByText("2 déc.")).toBeTruthy()
    expect(row.getByText("Boutique Tactical Lyon")).toBeTruthy()
    expect(row.getByText("Gearbox MP7 et silencieux")).toBeTruthy()
    expect(row.getByText("1 410,23 €")).toBeTruthy()
    expect(row.getByText("1 156,06 €")).toBeTruthy()
    expect(row.getByText("Accepté")).toBeTruthy()

    for (const status of ["Brouillon", "Envoyé", "Refusé", "Annulé"]) {
      expect(screen.getAllByText(status).length).toBeGreaterThan(0)
    }
  })

  it("shows the list of the chosen tab", async () => {
    await renderScreen(<QuotesListScreen {...quotesListFixture} />)

    fireEvent.click(screen.getByRole("tab", { name: "Refusés" }))

    const rows = await screen.findAllByRole("link", { name: /^D-\d{8}-\d{2}/ })
    expect(rows.map((row) => row.getAttribute("href"))).toEqual([
      "/quotes/D-20261114-01"
    ])
  })

  it("says when a tab has no quote", async () => {
    await renderScreen(<QuotesListScreen {...emptyQuotesListFixture} />)

    expect(screen.getByText("Aucun devis ici.")).toBeTruthy()
    expect(
      screen.queryAllByRole("link", { name: /^D-\d{8}-\d{2}/ })
    ).toHaveLength(0)
  })
})
