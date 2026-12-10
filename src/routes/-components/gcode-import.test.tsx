import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { useGcodeImport } from "@/routes/-components/gcode-import"
import { gcodeField } from "@/services/sliced-file.validator"

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ invalidate: async () => {} })
}))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

describe("useGcodeImport", () => {
  it("sends a file with only the comment lines, under the same name", async () => {
    const importGcode = vi.fn(async (_form: FormData) => ({
      ok: false as const,
      error: "UnreadableGcode" as const
    }))
    const { result } = renderHook(() => useGcodeImport(importGcode, vi.fn()))
    const gcode = "; filament used [g] = 1.2\nG1 X1 Y2 E0.1\n; end\nM84"

    await act(() =>
      result.current.read(
        new File([gcode], "plate.gcode", { type: "text/plain" })
      )
    )

    const sent = importGcode.mock.calls[0][0].get(gcodeField) as File
    expect(sent.name).toBe("plate.gcode")
    expect(await sent.text()).toBe("; filament used [g] = 1.2\n; end")
  })
})
