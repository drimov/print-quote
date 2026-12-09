import type { NewSpool } from "./spool.repository"

// Development spools, taken from the prototype.
const spool = (
  material: string,
  brand: string,
  colorName: string,
  color: string,
  purchasePriceCents: number
): NewSpool => ({
  material,
  brand,
  colorName,
  color,
  netWeightGrams: 1000,
  purchasePriceCents,
  alertThresholdGrams: 150,
  densityThousandths: null
})

// A seed spool may be archived.
type SeedSpool = NewSpool & { archivedAt?: Date }

export const spoolsSeed: SeedSpool[] = [
  spool("ASA", "Polymaker", "noir", "#1c1e20", 2650),
  spool("ABS", "Artillery", "turquoise", "#26a69a", 1890),
  spool("PETG", "Prusament", "noir galaxie", "#2b2b33", 2999),
  spool("PETG", "Prusament", "gris", "#8b8f93", 2999),
  spool("PLA", "Sunlu", "blanc", "#f4f4f0", 1699),
  // The spool of the sample G-code's profile, weighed nearly empty by the seed.
  spool("PETG", "Prusament", "orange", "#f2701d", 2999),
  // The archived spool of the prototype.
  {
    ...spool("PLA", "Sunlu", "rouge", "#d32f2f", 1699),
    archivedAt: new Date("2026-12-02T10:00:00Z")
  }
]
