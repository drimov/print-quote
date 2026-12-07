---
paths:
  - "src/**"
---

# Security

- Every response sends the security headers, set in one place: `Content-Security-Policy` (no inline script, `frame-ancestors 'none'`), `Strict-Transport-Security` (at least one year), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` turning off unused features. Target: grade A or better on Mozilla HTTP Observatory.
- Session cookies are `Secure`, `HttpOnly` and `SameSite`.
- The framework's CSRF protection stays on.
- The client IP (rate limits, logs) is read only from the header of a declared proxy, never from any `X-Forwarded-For`.
- Login attempts are limited.
- Dev tools are never reachable in production.
- Configuration fails closed: a missing variable stops the server, never turns a protection off.
- Every text input and query parameter has a maximum length, taken from `INTENT.md`.

## How to check

In review: headers set once, no protection turned off. Before a `dev` → `main` release: the `security-auditor` agent, and Mozilla HTTP Observatory on the deployed URL.
