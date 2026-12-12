import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

const fns = vi.hoisted(() => ({
  getClientsPageFn: vi.fn(async () => ({ clients: ["revenue"], archived: [] })),
  getNewQuotePageFn: vi.fn(async () => ({
    clients: ["plain"],
    products: [],
    quote: null
  }))
}))

vi.mock("@/services/clients.functions", () => ({
  addClientFn: vi.fn(),
  restoreClientFn: vi.fn(),
  getClientsPageFn: fns.getClientsPageFn
}))
vi.mock("@/services/products.functions", () => ({
  productSlicedFileFn: vi.fn()
}))
vi.mock("@/services/quotes.functions", () => ({
  getNewQuotePageFn: fns.getNewQuotePageFn
}))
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
    expect(fns.getClientsPageFn).not.toHaveBeenCalled()
  })

  it("the clients page loads the clients with their revenue", async () => {
    const loader = clientsRoute.options.loader as unknown as Loader
    expect((await loader({ deps: {} })).clients).toEqual(["revenue"])
    expect(fns.getNewQuotePageFn).not.toHaveBeenCalled()
  })
})
