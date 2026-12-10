import { Schema } from "effect"

import { quoteQuantitySchema } from "@/services/quotes.validator"
import { spoolSchema } from "@/services/spool.validator"
import {
  decodeFileUpload,
  fileUploadSchema,
  fileUploadValidator,
  uploadField
} from "@/services/upload.validator"

// Largest G-code accepted: 50 Mo (INTENT.md, Fichier tranché), counted as the
// systems show it, 50 × 1 024 × 1 024 bytes. Checked by the screen before
// sending, then by the service.
export const gcodeMaxBytes = 50 * 1024 * 1024

export function isGcodeTooLarge(bytes: number) {
  return bytes > gcodeMaxBytes
}

// The comment lines of a G-code, the only ones its reading looks at (values,
// objects, thumbnail): the screen sends them instead of the whole file, whose
// moves make most of its size. A host may refuse a larger request (Vercel
// Functions: 4.5 Mo); the server reads and checks them as any G-code.
export const gcodeComments = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith(";"))
    .join("\n")

// The form field that carries the G-code, read as the file it carries.
export const gcodeField = uploadField
export const gcodeUploadSchema = fileUploadSchema
export const gcodeUploadValidator = fileUploadValidator
export const decodeGcodeUpload = decodeFileUpload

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
