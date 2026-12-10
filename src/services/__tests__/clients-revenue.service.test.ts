import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import type { QuoteDecision } from "@/data/quotes.repository"
import {
  addQuote,
  markQuoteDecided,
  markQuoteSent,
  resetQuotesFake
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  clientQuote,
  clientQuoteLine
} from "@/services/__tests__/quotes-list-fixtures"
import { listClientsWithRevenue } from "@/services/quotes.service"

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

const noPdfHeader = {
  header: {
    companyName: null,
    companyAddress: null,
    companySiret: null,
    senderEmail: null,
    companyPhone: null
  },
  legalNotice: null
}

const decidedAt = new Date("2026-12-09T10:00:00Z")

let garage: number
let laura: number
let lastQuote = 0

// Adds a quote of 20 € before its adjustments; sends and decides it when a
// decision is given.
async function quoteOf(
  clientId: number,
  decision: QuoteDecision | "draft" | "sent",
  adjustments: Partial<ReturnType<typeof clientQuote>> = {}
) {
  await run(
    addQuote(
      { ...clientQuote(clientId, "2026-12-09"), ...adjustments },
      clientQuoteLine()
    )
  )
  const id = ++lastQuote
  if (decision === "draft") return
  await run(markQuoteSent(id, decidedAt, noPdfHeader, null))
  if (decision === "sent") return
  await run(markQuoteDecided(id, decision, decidedAt))
}

beforeEach(async () => {
  resetQuotesFake()
  resetSettingsFake()
  resetClientsFake()
  lastQuote = 0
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

const revenueOf = async (id: number) =>
  (await run(listClientsWithRevenue)).find((client) => client.id === id)

describe("listClientsWithRevenue", () => {
  it("gives a client without an accepted quote a revenue of 0", async () => {
    await quoteOf(garage, "draft")
    await quoteOf(garage, "sent")
    await quoteOf(garage, "declined")

    expect(await revenueOf(garage)).toEqual({
      id: garage,
      name: "Garage Moreau",
      email: "contact@garage-moreau.fr",
      revenueCents: 0
    })
  })

  it("sums the totals HT of the client's accepted quotes, adjustments included", async () => {
    await quoteOf(garage, "accepted")
    await quoteOf(garage, "accepted", { rushSurchargePercent: 50 })
    await quoteOf(garage, "declined")
    await quoteOf(laura, "accepted", { minimumPriceCents: 4500 })

    expect((await revenueOf(garage))?.revenueCents).toBe(5000)
    expect((await revenueOf(laura))?.revenueCents).toBe(4500)
  })
})
