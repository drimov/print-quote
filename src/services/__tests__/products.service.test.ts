import { Cause, Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { resetPrintersFake } from "@/data/printers.repository.fake"
import { resetProductsFake } from "@/data/products.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  addProduct,
  archiveProduct,
  listArchivedProducts,
  listProducts,
  productSlicedFile,
  restoreProduct,
  updateProduct
} from "@/services/products.service"
import { defaultMinutes } from "@/services/products.validator"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

beforeEach(() => {
  resetProductsFake()
  resetSlicedFilesFake()
})

const addPhoneStand = async (values = sampleValues) => {
  const file = await run(addSlicedFile(values))
  return run(
    addProduct({
      name: "Support de téléphone",
      slicedFileId: file.id,
      ...defaultMinutes,
      finishingMinutes: 12,
      realMarginPercent: 50
    })
  )
}

describe("listProducts", () => {
  it("has no product at first", async () => {
    expect(await run(listProducts)).toEqual([])
  })

  it("shows each product with its filament, printer, plate and print settings", async () => {
    const id = await addPhoneStand()

    expect(await run(listProducts)).toEqual([
      {
        id,
        name: "Support de téléphone",
        slicedFileId: 1,
        fileName: "phone-stand.gcode",
        filament: "PETG Prusament",
        // 11,34 g on the plate, 2 copies.
        gramsPerPieceHundredths: 567,
        printerModel: "Voron 2.4 350",
        // 2 h 5 min 12 s, to the minute.
        plateMinutes: 125,
        copiesPerPlate: 2,
        layerHeightMicrons: 200,
        infillPercent: 25,
        wallLoops: 4,
        ...defaultMinutes,
        finishingMinutes: 12,
        realMarginPercent: 50
      }
    ])
  })

  it("rounds the weight of a piece and the plate time", async () => {
    await addPhoneStand({
      ...sampleValues,
      copies: 3,
      filamentHundredthsGrams: 1000,
      printSeconds: 90
    })

    const [product] = await run(listProducts)
    expect(product?.gramsPerPieceHundredths).toBe(333)
    expect(product?.plateMinutes).toBe(2)
  })

  it("has no printer when the G-code gives no model", async () => {
    await addPhoneStand({ ...sampleValues, printerModel: "" })

    const [product] = await run(listProducts)
    expect(product?.printerModel).toBeNull()
  })
})

// Archives a product at this time, from the Effect clock.
function archiveAt(id: number, isoTime: string) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(isoTime))
      yield* archiveProduct({ id })
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

const names = async () => (await run(listProducts)).map(({ name }) => name)

describe("editing a product", () => {
  it("shows its new name, minutes, margin and G-code in the catalog", async () => {
    const id = await addPhoneStand()
    const canon = await run(
      addSlicedFile({ ...sampleValues, fileName: "canon.gcode", copies: 4 })
    )

    await run(
      updateProduct({
        id,
        name: "Support de téléphone XL",
        slicedFileId: canon.id,
        ...defaultMinutes,
        removalMinutes: 4,
        realMarginPercent: 40
      })
    )

    const [product] = await run(listProducts)
    expect(product).toMatchObject({
      id,
      name: "Support de téléphone XL",
      slicedFileId: canon.id,
      fileName: "canon.gcode",
      copiesPerPlate: 4,
      ...defaultMinutes,
      removalMinutes: 4,
      realMarginPercent: 40
    })
  })
})

describe("archiving a product", () => {
  it("takes it out of the catalog, into the archives, with the day from the clock", async () => {
    const id = await addPhoneStand()

    await archiveAt(id, "2026-10-12T08:00:00Z")

    expect(await run(listProducts)).toEqual([])
    expect(await run(listArchivedProducts)).toEqual([
      { id, name: "Support de téléphone", archivedOn: "12 oct." }
    ])
  })

  it("shows the archiving day in the Europe/Paris time zone", async () => {
    const id = await addPhoneStand()

    await archiveAt(id, "2026-10-11T22:30:00Z")

    expect(await run(listArchivedProducts)).toEqual([
      { id, name: "Support de téléphone", archivedOn: "12 oct." }
    ])
  })

  it("lists the latest archived product first", async () => {
    const first = await addPhoneStand()
    const second = await addPhoneStand()
    await run(
      updateProduct({
        id: second,
        name: "Canon court",
        slicedFileId: 2,
        ...defaultMinutes,
        realMarginPercent: 30
      })
    )

    await archiveAt(second, "2026-10-01T08:00:00Z")
    await archiveAt(first, "2026-10-12T08:00:00Z")

    expect((await run(listArchivedProducts)).map(({ name }) => name)).toEqual([
      "Support de téléphone",
      "Canon court"
    ])
  })

  it("brings a restored product back to the catalog", async () => {
    const id = await addPhoneStand()
    await archiveAt(id, "2026-10-12T08:00:00Z")

    await run(restoreProduct({ id }))

    expect(await names()).toEqual(["Support de téléphone"])
    expect(await run(listArchivedProducts)).toEqual([])
  })
})

describe("productSlicedFile", () => {
  beforeEach(() => {
    resetPrintersFake(
      [
        {
          model: "Voron 2.4 350",
          purchasePriceCents: 160000,
          upgradesCents: 0,
          resaleValueCents: 0,
          lifetimeMinutes: 8000 * 60,
          powerWatts: 200,
          preheatMinutes: 0
        }
      ],
      []
    )
    resetSpoolsFake([
      {
        id: 1,
        material: "PETG",
        brand: "Prusament",
        colorName: "orange",
        color: "#f2701d",
        netWeightGrams: 1000,
        purchasePriceCents: 2500,
        alertThresholdGrams: 150,
        densityThousandths: null,
        archivedAt: null
      }
    ])
  })

  it("reads the product's G-code, its spool and printer recognized", async () => {
    const id = await addPhoneStand()

    const view = await run(productSlicedFile(id))

    expect(view).toMatchObject({
      id: 1,
      fileName: "phone-stand.gcode",
      partName: "phone-stand",
      copies: 2,
      printer: { id: 1, model: "Voron 2.4 350" },
      spool: {
        status: "recognized",
        spool: { id: 1, name: "PETG Prusament orange" }
      }
    })
  })

  it("dies on an archived product, no longer offered", async () => {
    const id = await addPhoneStand()
    await archiveAt(id, "2026-10-12T08:00:00Z")

    const exit = await run(Effect.exit(productSlicedFile(id)))
    expect(exit._tag).toBe("Failure")
    if (exit._tag === "Failure")
      expect(Cause.pretty(exit.cause)).toContain("No product")
  })
})
