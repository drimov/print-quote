import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import {
  addQuote,
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import { CurrencyProvider } from "@/routes/-components/currency"
import { QuotesListScreen } from "@/routes/quotes/-components/quotes-list-screen"
import {
  clientQuote,
  clientQuoteLine
} from "@/services/__tests__/quotes-list-fixtures"
import {
  listQuotes,
  quotesByTab,
  type QuoteRow
} from "@/services/quotes.service"

vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

let garage: number

beforeEach(async () => {
  resetQuotesFake()
  resetSettingsFake()
  resetClientsFake()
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

// The list as read at this moment; now when none is given.
async function renderList(currency = "EUR", moment?: string) {
  const list = await run(
    moment === undefined
      ? listQuotes
      : Effect.gen(function* () {
          yield* TestClock.setTime(Date.parse(moment))
          return yield* listQuotes
        }).pipe(Effect.provide(TestClock.layer()))
  )
  return renderScreen(
    <CurrencyProvider currency={currency}>
      <QuotesListScreen {...list} />
    </CurrencyProvider>
  )
}

const quoteLinks = () =>
  screen.queryAllByRole("link", { name: /^D-\d{8}-\d{2}/ })

describe("QuotesListScreen", () => {
  it("lists every quote with its day, client, subject, amounts and status", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await run(addQuote(clientQuote(garage, "2026-12-10"), clientQuoteLine()))
    await renderList()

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
    expect(quoteLinks().map((link) => link.getAttribute("href"))).toEqual([
      "/quotes/D-20261210-01",
      "/quotes/D-20261209-01"
    ])

    const row = within(screen.getByRole("link", { name: /D-20261209-01/ }))
    expect(row.getByText("9 déc.")).toBeTruthy()
    expect(row.getByText("Garage Moreau")).toBeTruthy()
    expect(row.getByText("Supports de téléphone")).toBeTruthy()
    expect(row.getByText("20,00 €")).toBeTruthy()
    expect(row.getByText("10,00 €")).toBeTruthy()
    expect(row.getByText("Brouillon")).toBeTruthy()
  })

  it("shows the amounts in the currency of the settings", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await renderList("CHF")

    expect(screen.getByText("20,00 CHF")).toBeTruthy()
  })

  it("shows only the quotes of the chosen tab, with their status badge", async () => {
    const row = (quoteNumber: string, status: QuoteRow["status"]) => ({
      quoteNumber,
      issuedOn: "2026-12-09",
      clientName: "Garage Moreau",
      subject: "Supports de téléphone",
      totalCents: 2000,
      netProfitCents: 1000,
      status
    })
    await renderScreen(
      <QuotesListScreen
        quotesByTab={quotesByTab([
          row("D-20261209-03", "sent"),
          row("D-20261209-02", "draft"),
          row("D-20261209-01", "draft")
        ])}
      />
    )

    fireEvent.click(screen.getByRole("tab", { name: "Brouillons" }))
    await vi.waitFor(() =>
      expect(quoteLinks().map((link) => link.getAttribute("href"))).toEqual([
        "/quotes/D-20261209-02",
        "/quotes/D-20261209-01"
      ])
    )
    for (const link of quoteLinks())
      expect(within(link).getByText("Brouillon")).toBeTruthy()

    fireEvent.click(screen.getByRole("tab", { name: "Envoyés" }))
    await vi.waitFor(() =>
      expect(quoteLinks().map((link) => link.getAttribute("href"))).toEqual([
        "/quotes/D-20261209-03"
      ])
    )
  })

  it("says when a tab has no quote", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await renderList()

    fireEvent.click(screen.getByRole("tab", { name: "Refusés" }))

    expect(await screen.findByText("Aucun devis ici.")).toBeTruthy()
    expect(quoteLinks()).toHaveLength(0)
  })

  it("invites to create a quote when there is none", async () => {
    await renderList()

    expect(
      screen.getByRole("heading", { name: "Aucun devis pour l’instant" })
    ).toBeTruthy()
    expect(screen.queryAllByRole("tab")).toHaveLength(0)
    for (const link of screen.getAllByRole("link", { name: "Nouveau devis" }))
      expect(link.getAttribute("href")).toBe("/quotes/new")
    expect(quoteLinks()).toHaveLength(0)
  })

  it("shows a sent quote whose validity has passed in the cancelled tab only", async () => {
    // Issued on 9 December 2026, valid 30 days: until 8 January 2027.
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await run(addQuote(clientQuote(garage, "2026-12-10"), clientQuoteLine()))
    setFakeQuoteStatus(1, "sent")
    setFakeQuoteStatus(2, "sent")
    // 9 January 2027 in Paris: the first one has expired, not the second.
    await renderList("EUR", "2027-01-09T11:00:00Z")

    fireEvent.click(screen.getByRole("tab", { name: "Annulés" }))
    await vi.waitFor(() =>
      expect(quoteLinks().map((link) => link.getAttribute("href"))).toEqual([
        "/quotes/D-20261209-01"
      ])
    )
    expect(within(quoteLinks()[0]!).getByText("Annulé")).toBeTruthy()

    fireEvent.click(screen.getByRole("tab", { name: "Envoyés" }))
    await vi.waitFor(() =>
      expect(quoteLinks().map((link) => link.getAttribute("href"))).toEqual([
        "/quotes/D-20261210-01"
      ])
    )
  })
})
