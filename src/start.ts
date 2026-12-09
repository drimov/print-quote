import { createCsrfMiddleware, createStart } from "@tanstack/react-start"

import { securityHeadersMiddleware } from "@/services/security.middleware"

// A custom start instance replaces Start's default CSRF middleware: added back
// as documented, for server functions only (.claude/rules/security.md).
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn"
})

export const startInstance = createStart(() => ({
  // The security headers first, so a request rejected by CSRF gets them too.
  requestMiddleware: [securityHeadersMiddleware, csrfMiddleware]
}))
