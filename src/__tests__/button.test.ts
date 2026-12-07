import { describe, expect, it } from "vite-plus/test"

import { buttonVariants } from "@/components/ui/button"

describe("button", () => {
  it("keeps the invalid ring inside the clipped primary button", () => {
    const classes = buttonVariants({ variant: "default" }).split(" ")
    expect(classes).toContain("corner-cut")
    expect(classes).toContain("aria-invalid:ring-inset")
  })
})
