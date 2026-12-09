import { sql } from "drizzle-orm"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Effect, Layer } from "effect"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from "vite-plus/test"

import { Database, openDatabase, type Db } from "@/data/database"
import * as Real from "@/data/products.repository"
import * as Fake from "@/data/products.repository.fake"
import * as SlicedFiles from "@/data/sliced-file.repository"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"

const minutes = {
  designMinutes: 0,
  slicerMinutes: 10,
  launchMinutes: 5,
  removalMinutes: 3,
  finishingMinutes: 5,
  qualityMinutes: 2
}

// The test database (TEST_DATABASE_URL), migrated once; the products are
// emptied before each test. The sliced files are not: the sliced files
// contract runs at the same time on the same table. Both implementations read
// the sliced files of the database, through the real sliced files repository
// (the fake reads them through that repository too).
let db: Db
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
  await migrate(db, { migrationsFolder: "drizzle" })
})
afterAll(() => db.$client.end())

const implementations = [
  {
    name: "real",
    repository: Real,
    reset: () => db.execute(sql`truncate table products restart identity`)
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetProductsFake()
  }
] as const

describe.each(implementations)(
  "products repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no product at first", async () => {
      expect(await run(repository.listProducts)).toEqual([])
    })

    it("adds a product and lists it with the values of its G-code", async () => {
      const file = await run(SlicedFiles.addSlicedFile(sampleValues))
      const product = {
        name: "Support de téléphone",
        slicedFileId: file.id,
        ...minutes,
        realMarginPercent: 50
      }

      const id = await run(repository.addProduct(product))

      expect(await run(repository.listProducts)).toEqual([
        { id, ...product, slicedFile: file }
      ])
    })

    it("lists the products in the order they were added", async () => {
      const first = await run(SlicedFiles.addSlicedFile(sampleValues))
      const second = await run(
        SlicedFiles.addSlicedFile({ ...sampleValues, fileName: "canon.gcode" })
      )
      const product = { ...minutes, realMarginPercent: 33 }

      const silencer = await run(
        repository.addProduct({
          ...product,
          name: "Silencieux",
          slicedFileId: first.id
        })
      )
      const canon = await run(
        repository.addProduct({
          ...product,
          name: "Canon court",
          slicedFileId: second.id
        })
      )

      const listed = await run(repository.listProducts)
      expect(canon).not.toBe(silencer)
      expect(listed.map(({ id, name }) => ({ id, name }))).toEqual([
        { id: silencer, name: "Silencieux" },
        { id: canon, name: "Canon court" }
      ])
      expect(listed[1]?.slicedFile.fileName).toBe("canon.gcode")
    })
  }
)
