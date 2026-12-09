import { createContext, use } from "react"

// The currency of the settings (ISO 4217 code), loaded by the root route and
// read by every screen that shows or reads an amount. The euro by default.
const CurrencyContext = createContext("EUR")

export function CurrencyProvider({
  currency,
  children
}: {
  currency: string
  children: React.ReactNode
}) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>
}

export function useCurrency() {
  return use(CurrencyContext)
}
