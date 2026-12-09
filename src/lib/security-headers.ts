// The security headers of every response (.claude/rules/security.md), set
// once by the global request middleware of src/start.ts.

type SecurityHeadersOptions = {
  // The nonce of this request: TanStack Start puts it on the scripts it
  // renders (router option `ssr.nonce`).
  nonce: string
  // The Vite dev server injects inline scripts (React refresh, devtools)
  // without a nonce and talks to its HMR socket: only dev loosens the CSP.
  dev: boolean
}

// Browser features the application never uses.
const unusedFeatures = [
  "accelerometer",
  "autoplay",
  "browsing-topics",
  "camera",
  "display-capture",
  "encrypted-media",
  "geolocation",
  "gyroscope",
  "hid",
  "magnetometer",
  "microphone",
  "midi",
  "payment",
  "publickey-credentials-get",
  "screen-wake-lock",
  "serial",
  "usb",
  "xr-spatial-tracking"
]

const contentSecurityPolicy = ({ nonce, dev }: SecurityHeadersOptions) =>
  [
    "default-src 'self'",
    // A nonce turns 'unsafe-inline' off: dev has no nonce.
    dev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : `script-src 'self' 'nonce-${nonce}'`,
    // Inline styles: style attributes rendered by components and the <style>
    // the toasts (sonner) add at runtime, which carry no nonce.
    "style-src 'self' 'unsafe-inline'",
    // The company logo is stored and shown as a data URL.
    "img-src 'self' data:",
    // Vite inlines the smallest @fontsource subsets as data URLs.
    "font-src 'self' data:",
    dev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join("; ")

export const securityHeaders = (options: SecurityHeadersOptions) => ({
  "Content-Security-Policy": contentSecurityPolicy(options),
  // One year.
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": unusedFeatures.map((name) => `${name}=()`).join(", ")
})

// A fresh nonce of 128 random bits, base64-encoded, for each request.
export const createNonce = () =>
  btoa(String.fromCodePoint(...crypto.getRandomValues(new Uint8Array(16))))
