import { Cause, Effect } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { addQuote, resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  clientQuote,
  clientQuoteLine
} from "@/services/__tests__/quotes-list-fixtures"
import { archiveClient } from "@/services/clients.service"
import {
  listClientQuotes,
  listQuotes,
  quotesByTab,
  type QuoteRow
} from "@/services/quotes.service"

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

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const row = (quoteNumber: string, status: QuoteRow["status"]): QuoteRow => ({
  quoteNumber,
  issuedOn: "2026-12-09",
  clientName: "Garage Moreau",
  subject: "Supports de téléphone",
  totalCents: 2000,
  netProfitCents: 1000,
  status
})

let garage: number
let laura: number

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
  laura = await run(
    addClient({
      company: null,
      contactLastName: "Petit",
      contactFirstName: "Laura",
      email: "laura.petit@example.fr",
      address: null
    })
  )
})

describe("quotesByTab", () => {
  it("puts each quote in the tab of its status, and every quote in all", () => {
    const rows = [
      row("D-20261209-06", "cancelled"),
      row("D-20261209-05", "declined"),
      row("D-20261209-04", "accepted"),
      row("D-20261209-03", "sent"),
      row("D-20261209-02", "draft"),
      row("D-20261209-01", "draft")
    ]

    const tabs = quotesByTab(rows)

    expect(tabs.all).toEqual(rows)
    expect(tabs.draft.map((each) => each.quoteNumber)).toEqual([
      "D-20261209-02",
      "D-20261209-01"
    ])
    expect(tabs.sent.map((each) => each.quoteNumber)).toEqual(["D-20261209-03"])
    expect(tabs.accepted.map((each) => each.quoteNumber)).toEqual([
      "D-20261209-04"
    ])
    expect(tabs.declined.map((each) => each.quoteNumber)).toEqual([
      "D-20261209-05"
    ])
    expect(tabs.cancelled.map((each) => each.quoteNumber)).toEqual([
      "D-20261209-06"
    ])
  })
})

describe("listQuotes", () => {
  it("has every tab empty without any quote", async () => {
    expect(await run(listQuotes)).toEqual({
      quotesByTab: {
        all: [],
        draft: [],
        sent: [],
        accepted: [],
        declined: [],
        cancelled: []
      }
    })
  })

  it("lists every quote ready to show, the latest first, the drafts in their tab", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await run(
      addQuote(
        { ...clientQuote(laura, "2026-12-09"), subject: "Pièce de mixeur" },
        clientQuoteLine()
      )
    )
    await run(addQuote(clientQuote(garage, "2026-12-10"), clientQuoteLine()))

    const { quotesByTab: tabs } = await run(listQuotes)

    // 10 € of filament at 50 % of real margin: sold 20 €, 10 € of profit.
    const shown = {
      issuedOn: "2026-12-09",
      clientName: "Garage Moreau",
      subject: "Supports de téléphone",
      totalCents: 2000,
      netProfitCents: 1000,
      status: "draft"
    }
    expect(tabs.all).toEqual([
      { ...shown, quoteNumber: "D-20261210-01", issuedOn: "2026-12-10" },
      {
        ...shown,
        quoteNumber: "D-20261209-02",
        clientName: "Laura Petit",
        subject: "Pièce de mixeur"
      },
      { ...shown, quoteNumber: "D-20261209-01" }
    ])
    expect(tabs.draft).toEqual(tabs.all)
    expect([tabs.sent, tabs.accepted, tabs.declined, tabs.cancelled]).toEqual([
      [],
      [],
      [],
      []
    ])
  })

  it("shows the total adjusted by the rush surcharge, the discount and the minimum price", async () => {
    await run(
      addQuote(
        {
          ...clientQuote(garage, "2026-12-09"),
          rushSurchargePercent: 20,
          discountPercent: 10
        },
        clientQuoteLine()
      )
    )
    await run(
      addQuote(
        { ...clientQuote(garage, "2026-12-10"), minimumPriceCents: 5000 },
        clientQuoteLine()
      )
    )

    const { quotesByTab: tabs } = await run(listQuotes)
    // 20 € × 1,2 × 0,9 = 21,60 €, 11,60 € of profit; then the 50 € minimum.
    expect(
      tabs.all.map(({ totalCents, netProfitCents }) => [
        totalCents,
        netProfitCents
      ])
    ).toEqual([
      [5000, 4000],
      [2160, 1160]
    ])
    expect(
      (await run(listClientQuotes(garage))).map((row) => row.totalCents)
    ).toEqual([5000, 2160])
  })

  it("keeps an archived client's quotes, under its name", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))

    await run(archiveClient(garage))

    const { quotesByTab: tabs } = await run(listQuotes)
    expect(tabs.all.map((each) => [each.quoteNumber, each.clientName])).toEqual(
      [["D-20261209-01", "Garage Moreau"]]
    )
    expect(await run(listClientQuotes(garage))).toHaveLength(1)
  })

  it("dies on a quote whose client does not exist", async () => {
    await run(addQuote(clientQuote(99, "2026-12-09"), clientQuoteLine()))

    const exit = await run(Effect.exit(listQuotes))

    expect(exit._tag === "Failure" && Cause.hasDies(exit.cause)).toBe(true)
    expect(exit._tag === "Failure" && Cause.pretty(exit.cause)).toContain(
      "No client"
    )
  })
})

describe("listClientQuotes", () => {
  it("lists the client's quotes only, the latest first", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))
    await run(addQuote(clientQuote(laura, "2026-12-09"), clientQuoteLine()))
    await run(
      addQuote(
        { ...clientQuote(garage, "2026-12-10"), subject: "Silencieux" },
        { ...clientQuoteLine(), filamentCents: 2000 }
      )
    )

    expect(await run(listClientQuotes(garage))).toEqual([
      {
        quoteNumber: "D-20261210-01",
        subject: "Silencieux",
        totalCents: 4000,
        status: "draft"
      },
      {
        quoteNumber: "D-20261209-01",
        subject: "Supports de téléphone",
        totalCents: 2000,
        status: "draft"
      }
    ])
  })

  it("has no quote for a client without any", async () => {
    await run(addQuote(clientQuote(garage, "2026-12-09"), clientQuoteLine()))

    expect(await run(listClientQuotes(laura))).toEqual([])
  })
})
