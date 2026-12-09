import { createMiddleware } from "@tanstack/react-start"
import { setResponseHeaders } from "@tanstack/react-start/server"

import { createNonce, securityHeaders } from "@/lib/security-headers"

// Global request middleware (src/start.ts): runs before every page, server
// function and server route; Start applies the headers to whatever response
// comes back. The nonce reaches the router through the global context
// (src/router.tsx).
export const securityHeadersMiddleware = createMiddleware().server(
  ({ next }) => {
    const nonce = createNonce()
    setResponseHeaders(
      new Headers(securityHeaders({ nonce, dev: import.meta.env.DEV }))
    )
    return next({ context: { nonce } })
  }
)
