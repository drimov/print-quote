import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import {
  addProduct,
  archiveProduct,
  resetProductsFake
} from "@/data/products.repository.fake"
import { resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import {
  acceptedWithoutDate,
  dashboardAt,
  dashboardSettings,
  dashboardSpool,
  decidedQuote,
  line
} from "@/services/__tests__/dashboard-fixtures"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { archiveClient } from "@/services/clients.service"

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

const company = (name: string) =>
  run(
    addClient({
      company: name,
      contactLastName: null,
      contactFirstName: null,
      email: "contact@example.fr",
      address: null
    })
  )

let garage: number

beforeEach(async () => {
  resetQuotesFake()
  resetClientsFake()
  resetProductsFake()
  resetSlicedFilesFake()
  resetSpoolsFake([dashboardSpool()])
  resetSettingsFake(dashboardSettings())
  garage = await company("Garage Moreau")
})

describe("getDashboard", () => {
  it("has no dashboard without any quote, only the month and the previous one", async () => {
    expect(await dashboardAt(now)).toEqual({
      month: "2026-12",
      previousMonth: "2026-11",
      dashboard: null
    })
  })

  it("has a dashboard at zero as soon as there is a quote, even a draft", async () => {
    await decidedQuote(garage, "2026-12-02T10:00:00Z", { status: "draft" })

    const { dashboard } = await dashboardAt(now)

    expect(dashboard).toMatchObject({
      revenue: { cents: 0, previousCents: 0, change: null },
      topProducts: [],
      topClients: []
    })
  })

  it("counts in the revenue of a month the total of the quotes accepted that month, never a declined, cancelled, draft or sent one", async () => {
    // 20 €; 20 € + 10 % − 20 % = 17,60 €; under the minimum price of 50 €.
    await decidedQuote(garage, "2026-12-02T10:00:00Z")
    await decidedQuote(garage, "2026-12-03T10:00:00Z", {
      adjustments: { rushSurchargePercent: 10, discountPercent: 20 }
    })
    await decidedQuote(garage, "2026-12-04T10:00:00Z", {
      adjustments: { minimumPriceCents: 5000 }
    })
    await decidedQuote(garage, "2026-12-05T10:00:00Z", {
      decision: "declined"
    })
    for (const status of ["cancelled", "draft", "sent"] as const)
      await decidedQuote(garage, "2026-12-06T10:00:00Z", { status })

    const { dashboard } = await dashboardAt(now)

    expect(dashboard?.revenue.cents).toBe(2000 + 1760 + 5000)
  })

  it("gives each indicator its value for the month and for the previous one", async () => {
    await decidedQuote(garage, "2026-10-20T10:00:00Z")
    await decidedQuote(garage, "2026-11-20T10:00:00Z")
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await decidedQuote(garage, "2026-12-10T10:00:00Z")

    const { dashboard } = await dashboardAt(now)

    expect(dashboard).toMatchObject({
      revenue: {
        cents: 4000,
        previousCents: 2000,
        change: { percent: 100, sign: "+", rising: true }
      },
      netProfit: { cents: 2000, previousCents: 1000 },
      realMargin: { percent: 50, previousPercent: 50 },
      hourlyEarnings: { cents: 1000, previousCents: 1000 }
    })
  })

  it("gives the change of the revenue as a size, a sign and whether it rose", async () => {
    await decidedQuote(garage, "2026-11-20T10:00:00Z")
    await decidedQuote(garage, "2026-11-21T10:00:00Z")
    await decidedQuote(garage, "2026-12-10T10:00:00Z")
    expect((await dashboardAt(now)).dashboard?.revenue.change).toEqual({
      percent: 50,
      sign: "−",
      rising: false
    })
  })

  it("never counts an accepted quote that has no decision date", async () => {
    await acceptedWithoutDate(garage, "2026-12-10")
    await decidedQuote(garage, "2026-12-11T10:00:00Z")
    expect((await dashboardAt(now)).dashboard?.revenue.cents).toBe(2000)
  })

  it("gives the net profit, the average real margin and the hourly earnings of the month", async () => {
    // 20 € for 10 € in 1 h; 40 € for 30 € in 2 h.
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await decidedQuote(garage, "2026-12-02T10:00:00Z", {
      lines: [line(3000, 25, { hours: 2 })]
    })

    const { dashboard } = await dashboardAt(now)

    expect(dashboard).toMatchObject({
      revenue: { cents: 6000, previousCents: 0, change: null },
      netProfit: { cents: 2000, previousCents: 0 },
      realMargin: { percent: 33, previousPercent: null },
      hourlyEarnings: { cents: 667, previousCents: null }
    })
  })

  it("counts a quote accepted on the last evening of a month in the month of the settings' time zone", async () => {
    // 30 November, 23:30 UTC: already December in Paris, still November in
    // New York.
    await decidedQuote(garage, "2026-11-30T23:30:00Z")

    const paris = await dashboardAt(now)
    expect(paris.dashboard?.revenue).toMatchObject({
      cents: 2000,
      previousCents: 0
    })

    resetSettingsFake(dashboardSettings("America/New_York"))
    const newYork = await dashboardAt(now)
    expect(newYork.dashboard?.revenue).toMatchObject({
      cents: 0,
      previousCents: 2000
    })
  })

  it("charts the last 12 months, the oldest first, with bars in part of the best revenue", async () => {
    await decidedQuote(garage, "2025-12-15T10:00:00Z")
    await decidedQuote(garage, "2026-01-10T10:00:00Z")
    await decidedQuote(garage, "2026-01-11T10:00:00Z")
    // Sold at nothing: a loss of 10 €.
    await decidedQuote(garage, "2026-03-10T10:00:00Z", {
      adjustments: { discountPercent: 100 }
    })
    await decidedQuote(garage, "2026-12-01T10:00:00Z")

    const months = (await dashboardAt(now)).dashboard?.months ?? []

    expect(months.map((month) => month.month)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12"
    ])
    expect(months[0]).toEqual({
      month: "2026-01",
      revenueCents: 4000,
      netProfitCents: 2000,
      revenueShare: 100,
      netProfitShare: 50
    })
    expect(months[1]).toEqual({
      month: "2026-02",
      revenueCents: 0,
      netProfitCents: 0,
      revenueShare: 0,
      netProfitShare: 0
    })
    expect(months[2]).toEqual({
      month: "2026-03",
      revenueCents: 0,
      netProfitCents: -1000,
      revenueShare: 0,
      netProfitShare: 0
    })
    expect(months[11]).toEqual({
      month: "2026-12",
      revenueCents: 2000,
      netProfitCents: 1000,
      revenueShare: 50,
      netProfitShare: 25
    })
  })

  it("charts the months across the turn of the year", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")

    const view = await dashboardAt("2027-01-10T10:00:00Z")

    expect(view.month).toBe("2027-01")
    expect(view.previousMonth).toBe("2026-12")
    const months = view.dashboard?.months ?? []
    expect(months[0]?.month).toBe("2026-02")
    expect(months[11]?.month).toBe("2027-01")
    expect(months[10]?.revenueCents).toBe(2000)
  })

  it("ranks the products and the clients that brought in the most over the 12 months", async () => {
    const file = await run(addSlicedFile(sampleValues))
    const product = (name: string) =>
      run(
        addProduct({
          name,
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
    const gearbox = await product("Gearbox MP7")
    const silencer = await product("Silencieux")
    const barrel = await product("Canon court")
    const laura = await run(
      addClient({
        company: null,
        contactLastName: "Petit",
        contactFirstName: "Laura",
        email: "laura.petit@example.fr",
        address: null
      })
    )

    // Gearbox 20 € and silencer 40 €, with 50 % of discount: 10 € and 20 €.
    await decidedQuote(garage, "2026-06-10T10:00:00Z", {
      lines: [
        line(1000, 50, { productId: gearbox }),
        line(2000, 50, { productId: silencer })
      ],
      adjustments: { discountPercent: 50 }
    })
    await decidedQuote(garage, "2026-12-01T10:00:00Z", {
      lines: [line(1000, 50, { productId: gearbox })]
    })
    // A one-off part is not a product.
    await decidedQuote(laura, "2026-12-02T10:00:00Z")
    // Sold at nothing but the minimum price of 10 €: the client brings in
    // 10 €, the product nothing.
    await decidedQuote(laura, "2026-12-02T11:00:00Z", {
      lines: [line(0, 50, { productId: barrel })],
      adjustments: { minimumPriceCents: 1000 }
    })
    // Declined, or older than 12 months: not counted.
    await decidedQuote(laura, "2026-12-03T10:00:00Z", {
      lines: [line(50000, 50, { productId: silencer })],
      decision: "declined"
    })
    await decidedQuote(laura, "2025-11-03T10:00:00Z", {
      lines: [line(50000, 50, { productId: silencer })]
    })
    // Taken out of the catalog and archived, they keep their names.
    await run(archiveProduct(gearbox, new Date("2026-12-05T10:00:00Z")))
    await run(archiveClient(laura))

    const { dashboard } = await dashboardAt(now)

    expect(dashboard?.topProducts).toEqual([
      { name: "Gearbox MP7", amountCents: 3000, share: 100 },
      { name: "Silencieux", amountCents: 2000, share: 67 }
    ])
    expect(dashboard?.topClients).toEqual([
      { name: "Garage Moreau", amountCents: 5000, share: 100 },
      { name: "Laura Petit", amountCents: 3000, share: 60 }
    ])
  })

  it("keeps the 5 best clients, by name when their amounts are equal", async () => {
    resetClientsFake()
    for (const name of ["Fabre", "Bernard", "Etienne", "Dupont", "Celli"]) {
      const id = await company(name)
      await decidedQuote(id, "2026-12-01T10:00:00Z")
    }
    const best = await company("Zola")
    await decidedQuote(best, "2026-12-02T10:00:00Z", {
      lines: [line(2000, 50)]
    })

    const { dashboard } = await dashboardAt(now)

    expect(dashboard?.topClients.map((client) => client.name)).toEqual([
      "Zola",
      "Bernard",
      "Celli",
      "Dupont",
      "Etienne"
    ])
  })
})
