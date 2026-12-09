import type { NewPrinter } from "./printers.repository"

// Development printers, taken from the prototype.
export const printersSeed: NewPrinter[] = [
  {
    model: "Voron 2.4 350",
    purchasePriceCents: 165000,
    upgradesCents: 25000,
    resaleValueCents: 40000,
    lifetimeMinutes: 8000 * 60,
    powerWatts: 180,
    preheatMinutes: 10
  },
  {
    model: "Prusa MK4S",
    purchasePriceCents: 110000,
    upgradesCents: 0,
    resaleValueCents: 30000,
    lifetimeMinutes: 6000 * 60,
    powerWatts: 120,
    preheatMinutes: 5
  }
]
