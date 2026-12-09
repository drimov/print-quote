import { eq } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { slicedFiles } from "@/data/schema"

export type SlicedFile = typeof slicedFiles.$inferSelect
export type NewSlicedFile = Omit<SlicedFile, "id">

// Keeps the values read in a G-code; gives back the row created.
export const addSlicedFile = (
  file: NewSlicedFile
): Effect.Effect<SlicedFile, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [added] = yield* Effect.promise(() =>
      db.insert(slicedFiles).values(file).returning()
    )
    if (!added) return yield* Effect.die("The sliced file was not added")
    return added
  })

// A sliced file, undefined when there is none with this id.
export const getSlicedFile = (
  id: number
): Effect.Effect<SlicedFile | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [file] = yield* Effect.promise(() =>
      db.select().from(slicedFiles).where(eq(slicedFiles.id, id))
    )
    return file
  })
