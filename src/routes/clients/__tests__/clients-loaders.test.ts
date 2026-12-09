import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

const fns = vi.hoisted(() => ({
  listClientsFn: vi.fn(async () => ["plain"]),
  listClientsWithRevenueFn: vi.fn(async () => ["revenue"]),
  listArchivedClientsFn: vi.fn(async () => []),
  listProductsFn: vi.fn(async () => []),
  getQuoteFn: vi.fn(async () => null)
}))

vi.mock("@/services/clients.functions", () => ({
  addClientFn: vi.fn(),
  restoreClientFn: vi.fn(),
  listClientsFn: fns.listClientsFn,
  listClientsWithRevenueFn: fns.listClientsWithRevenueFn,
  listArchivedClientsFn: fns.listArchivedClientsFn
}))
vi.mock("@/services/products.functions", () => ({
  listProductsFn: fns.listProductsFn,
  productSlicedFileFn: vi.fn()
}))
vi.mock("@/services/quotes.functions", () => ({ getQuoteFn: fns.getQuoteFn }))
vi.mock("@/services/sliced-file.functions", () => ({}))

const { Route: clientsRoute } = await import("@/routes/clients/index")
const { Route: newQuoteRoute } = await import("@/routes/quotes/new")

type Loader = (ctx: { deps: { quote?: string } }) => Promise<{
  clients: unknown
}>

beforeEach(() => vi.clearAllMocks())

describe("clients loaders", () => {
  it("the new quote loads the clients without their revenue", async () => {
    const loader = newQuoteRoute.options.loader as unknown as Loader
    expect((await loader({ deps: {} })).clients).toEqual(["plain"])
    expect(fns.listClientsWithRevenueFn).not.toHaveBeenCalled()
  })

  it("the clients page loads the clients with their revenue", async () => {
    const loader = clientsRoute.options.loader as unknown as Loader
    expect((await loader({ deps: {} })).clients).toEqual(["revenue"])
    expect(fns.listClientsFn).not.toHaveBeenCalled()
  })
})
