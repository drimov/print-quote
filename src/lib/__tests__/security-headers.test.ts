import { describe, expect, it } from "vite-plus/test"

import { createNonce, securityHeaders } from "@/lib/security-headers"

const directive = (csp: string, name: string) =>
  csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `))

describe("security headers", () => {
  it("allows in production only the scripts carrying the request's nonce", () => {
    const csp = securityHeaders({ nonce: "abc123", dev: false })[
      "Content-Security-Policy"
    ]
    expect(directive(csp, "script-src")).toBe(
      "script-src 'self' 'nonce-abc123'"
    )
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'")
    expect(directive(csp, "object-src")).toBe("object-src 'none'")
    expect(directive(csp, "img-src")).toBe("img-src 'self' data:")
    expect(directive(csp, "font-src")).toBe("font-src 'self' data:")
  })

  it("loosens scripts and connections only for the Vite dev server", () => {
    const csp = securityHeaders({ nonce: "abc123", dev: true })[
      "Content-Security-Policy"
    ]
    expect(directive(csp, "script-src")).toBe(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    )
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' ws: wss:")
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'")
  })

  it("sends the other headers of the security rule", () => {
    const headers = securityHeaders({ nonce: "abc123", dev: false })
    expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000")
    expect(headers["X-Content-Type-Options"]).toBe("nosniff")
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin")
    expect(headers["Permissions-Policy"]).toContain("camera=()")
    expect(headers["Permissions-Policy"]).toContain("geolocation=()")
  })

  it("draws a new base64 nonce of 128 bits for every request", () => {
    const first = createNonce()
    expect(first).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(createNonce()).not.toBe(first)
  })
})
