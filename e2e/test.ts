import { expect, test as base, type Page, type Request } from "@playwright/test"

export { expect }

// "GET getQuotePageFn": the server function called, out of its encoded id.
const described = (request: Request) => {
  const id = new URL(request.url()).pathname.replace("/_serverFn/", "")
  const name = /"export":"(\w+?)_createServerFn/.exec(
    Buffer.from(id, "base64url").toString()
  )
  return `${request.method()} ${name?.[1] ?? id}`
}

// The server function calls of each test's page still waiting for their
// answer.
const inFlight = new WeakMap<Page, Set<Request>>()

// Waits until the page has no server function call in flight: a toast shows
// before the screen has read its data again (router.invalidate()), and a
// navigation then would cut that reload.
export async function atRest(page: Page) {
  const pending = inFlight.get(page)
  if (!pending) return
  await expect
    .poll(() => [...pending].map(described), {
      message: "server function calls still in flight"
    })
    .toEqual([])
}

// Every spec's test: its page ends at rest. A server function call cut by a
// navigation means the test moved on while the screen was loading: the test
// fails, naming the call, instead of leaving "aborted" in the server log.
export const test = base.extend({
  // `run` is the `use` of Playwright fixtures, renamed for the React hooks rule.
  page: async ({ page }, run) => {
    const pending = new Set<Request>()
    const cut: string[] = []
    // The calls of the server functions: what a screen loads and saves. The
    // dev server's modules and the dev tools' stream are left out.
    const followed = (request: Request) =>
      new URL(request.url()).pathname.startsWith("/_serverFn/")
    page.on("request", (request) => {
      if (followed(request)) pending.add(request)
    })
    page.on("requestfinished", (request) => pending.delete(request))
    page.on("requestfailed", (request) => {
      if (!followed(request)) return
      pending.delete(request)
      cut.push(`${described(request)} (${request.failure()?.errorText})`)
    })
    inFlight.set(page, pending)
    await run(page)
    // The page is closed once at rest, never in the middle of a call.
    await atRest(page)
    // Checked once at rest: a cut call may be reported late.
    expect(cut, "server function calls cut before their answer").toEqual([])
  }
})
