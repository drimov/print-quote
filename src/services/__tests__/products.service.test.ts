import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { resetProductsFake } from "@/data/products.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { addProduct, listProducts } from "@/services/products.service"
import { defaultMinutes } from "@/services/products.validator"

vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)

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
