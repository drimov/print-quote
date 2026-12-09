import type { NewPrinter, WearPartFields } from "./printers.repository"

const part = (
  name: string,
  euros: number,
  lifetimeHours: number,
  usedHours: number
): WearPartFields => ({
  name,
  priceCents: euros * 100,
  lifetimeMinutes: lifetimeHours * 60,
  usedMinutes: usedHours * 60
})

// Development wear parts of each seeded printer, by model, from the prototype.
export const wearPartsSeed: Record<string, WearPartFields[]> = {
  "Voron 2.4 350": [
    part("Buse", 12, 480, 455),
    part("Plateau PEI", 45, 1500, 620),
    part("Courroies", 30, 3000, 1840),
    part("Ventilateurs", 25, 2000, 1210),
    part("Hotend", 60, 4000, 2390)
  ],
  "Prusa MK4S": [
    part("Buse", 15, 500, 120),
    part("Plateau PEI", 40, 1500, 980),
    part("Courroies", 20, 3000, 980),
    part("Ventilateurs", 20, 2000, 980)
  ]
}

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
