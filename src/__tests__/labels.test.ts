import { describe, expect, it } from "vite-plus/test"

import { badgeVariants } from "@/components/ui/badge"
import { labels } from "@/lib/labels"

describe("labels", () => {
  it("carries the badge variant with each status label", () => {
    for (const [name, status] of Object.entries(labels.status)) {
      expect(status.variant).toBe(name)
      expect(status.label.length).toBeGreaterThan(0)
      expect(() => badgeVariants({ variant: status.variant })).not.toThrow()
    }
  })

  it("has a single success label shared by badge and toast", () => {
    expect(labels.success).toBe("Succès")
  })
})
