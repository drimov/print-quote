import { Effect, Schema, SchemaGetter, SchemaIssue } from "effect"

import { quoteQuantitySchema } from "@/services/quotes.validator"
import { spoolSchema } from "@/services/spool.validator"

// Largest G-code accepted: 50 Mo (INTENT.md, Fichier tranché), counted as the
// systems show it, 50 × 1 024 × 1 024 bytes. Checked by the screen before
// sending, then by the service.
export const gcodeMaxBytes = 50 * 1024 * 1024

export function isGcodeTooLarge(bytes: number) {
  return bytes > gcodeMaxBytes
}

// The form field that carries the G-code.
export const gcodeField = "file"

// The form the screen sends, read as the G-code file it carries.
export const gcodeUploadSchema = Schema.instanceOf(FormData).pipe(
  Schema.decodeTo(Schema.instanceOf(File), {
    decode: SchemaGetter.transformEffect((form: FormData) => {
      const file = form.get(gcodeField)
      return file instanceof File
        ? Effect.succeed(file)
        : Effect.fail(
            new SchemaIssue.InvalidValue({ message: "Aucun fichier." }, form)
          )
    }),
    encode: SchemaGetter.transform((file: File) => {
      const form = new FormData()
      form.set(gcodeField, file)
      return form
    })
  })
)

export const gcodeUploadValidator = Schema.toStandardSchemaV1(gcodeUploadSchema)

// The file the form carries, as the server function reads it; throws without one.
export const decodeGcodeUpload = Schema.decodeUnknownSync(gcodeUploadSchema)

// A sliced file id: a whole number of the integer column (1 to 2 147 483 647).
const slicedFileIdSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 1, maximum: 2147483647 })
)

// The spool created from a sliced file: the file's id, the fields of the
// spool form and the quantity of the quote form, for its stock. The density
// comes from the file, never from the form.
export const spoolFromSlicedFileValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    slicedFileId: slicedFileIdSchema,
    spool: spoolSchema,
    quantity: quoteQuantitySchema
  })
)

// The spool of a sliced file for the quantity typed in the quote form.
export const spoolMatchValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    slicedFileId: slicedFileIdSchema,
    quantity: quoteQuantitySchema
  })
)
