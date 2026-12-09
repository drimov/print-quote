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
