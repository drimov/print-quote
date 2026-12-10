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
import * as Real from "@/data/sliced-file.repository"
import * as Fake from "@/data/sliced-file.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"

// The test database (TEST_DATABASE_URL), migrated once. Its sliced files are
// never emptied: products refer to them, and the products contract runs at the
// same time on the same tables. Each test reads back only the rows it added.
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
    reset: async () => {}
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetSlicedFilesFake()
  }
] as const

describe.each(implementations)(
  "sliced files repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("adds a sliced file and gives it back with its id", async () => {
      const added = await run(repository.addSlicedFile(sampleValues))

      expect(added).toEqual({ id: added.id, ...sampleValues })
      expect(await run(repository.getSlicedFile(added.id))).toEqual(added)
    })

    it("keeps a sliced file without thumbnail", async () => {
      const added = await run(
        repository.addSlicedFile({ ...sampleValues, thumbnail: null })
      )

      expect((await run(repository.getSlicedFile(added.id)))?.thumbnail).toBe(
        null
      )
    })

    it("gives each sliced file its own id", async () => {
      const first = await run(repository.addSlicedFile(sampleValues))
      const second = await run(
        repository.addSlicedFile({ ...sampleValues, fileName: "other.gcode" })
      )

      expect(second.id).not.toBe(first.id)
      expect((await run(repository.getSlicedFile(second.id)))?.fileName).toBe(
        "other.gcode"
      )
    })

    it("has no sliced file for an unknown id", async () => {
      // The largest id of the integer column: never reached by the tests.
      expect(await run(repository.getSlicedFile(2_147_483_647))).toBeUndefined()
    })
  }
)
