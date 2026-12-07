import { notFound } from "@tanstack/react-router"

// Dev tools are never reachable in production: call from a route's beforeLoad.
export const assertDev = (isDev: boolean = import.meta.env.DEV) => {
  if (!isDev) throw notFound()
}
