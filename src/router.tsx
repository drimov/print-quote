import { createRouter as createTanStackRouter } from "@tanstack/react-router"
import { getGlobalStartContext } from "@tanstack/react-start"

import { NotFound } from "./routes/-components/not-found"
import { routeTree } from "./routeTree.gen"

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    defaultNotFoundComponent: NotFound,
    scrollRestoration: true,
    // A link hovered loads its page ahead; the page reuses that data when
    // opened within 30 s (the default preload stale time).
    defaultPreload: "intent",
    // A reload (router.invalidate() after a mutation) keeps the reference of
    // every part of the loader data that did not change: React Compiler then
    // skips the components fed only by those parts.
    defaultStructuralSharing: true,
    // The CSP nonce of the request (src/services/security.middleware.ts), put
    // by Start on the scripts and styles it renders; the client reads it back
    // from the csp-nonce meta tag.
    ssr: { nonce: getGlobalStartContext()?.nonce }
  })

  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
