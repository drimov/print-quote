import { Effect, Schema, SchemaGetter, SchemaIssue } from "effect"

// The form field that carries an uploaded file (G-code, logo).
export const uploadField = "file"

// A form the screen sends (multipart), read as the file it carries.
export const fileUploadSchema = Schema.instanceOf(FormData).pipe(
  Schema.decodeTo(Schema.instanceOf(File), {
    decode: SchemaGetter.transformEffect((form: FormData) => {
      const file = form.get(uploadField)
      return file instanceof File
        ? Effect.succeed(file)
        : Effect.fail(
            new SchemaIssue.InvalidValue({ message: "Aucun fichier." }, form)
          )
    }),
    encode: SchemaGetter.transform((file: File) => {
      const form = new FormData()
      form.set(uploadField, file)
      return form
    })
  })
)

export const fileUploadValidator = Schema.toStandardSchemaV1(fileUploadSchema)

// The file a form carries, as a server function reads it; throws without one.
export const decodeFileUpload = Schema.decodeUnknownSync(fileUploadSchema)

// Room for the form around an uploaded file: its multipart boundaries and
// headers, and what Start adds to it.
export const uploadFormMarginBytes = 64 * 1024

// Whether an upload form must be refused from the size its request announces
// (Content-Length), before the server reads it into memory (issue #227): well
// over the largest file accepted, or not announced. A smaller file over the
// limit still reaches its service, which names the error. Node never reads
// more of a body than its Content-Length.
export function isUploadBodyTooLarge(
  contentLength: string | null,
  maxFileBytes: number
) {
  if (!contentLength || !/^\d+$/.test(contentLength)) return true
  return Number(contentLength) > maxFileBytes + uploadFormMarginBytes
}
