import {
  createFormHook,
  createFormHookContexts,
  revalidateLogic,
  useSelector
} from "@tanstack/react-form"

import { FormField, type FormFieldData } from "@/routes/-components/form-dialog"

// The forms of the application, on TanStack Form: each field's typed text in
// the form state, the values read and checked on submit.
export const { fieldContext, formContext, useFieldContext } =
  createFormHookContexts()

// The first message among a field's errors, set by the form-level check on
// submit; a name that is no field of the form (a file read, a color picked)
// keeps its message too.
export const firstError = (errors: readonly unknown[] | undefined) =>
  errors?.find((error): error is string => typeof error === "string")

// The first message of a name in the form's field meta: a field, or a value
// kept beside the form (a file read, a color picked).
export const messageOf = (fieldMeta: object, name: string) =>
  firstError(
    (fieldMeta as Partial<Record<string, { errors: readonly unknown[] }>>)[name]
      ?.errors
  )

function useFieldError() {
  const field = useFieldContext<string>()
  return useSelector(field.store, (state) => firstError(state.meta.errors))
}

// A typed field of a dialog: label on the left, input on the right, its
// message under it.
function TextField({
  data,
  type
}: {
  data: FormFieldData
  type?: React.HTMLInputTypeAttribute
}) {
  const field = useFieldContext<string>()
  const error = useFieldError()
  return (
    <FormField
      field={data}
      type={type}
      text={field.state.value}
      onChange={field.handleChange}
      error={error}
    />
  )
}

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField },
  formComponents: {}
})

// What a form's check gives back: the values read, or each field's message.
type Checked<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<string, string>> }

// The form-level validator of a form: the message of each refused field, or
// nothing when the typed texts read as valid values.
export const fieldErrors = <A,>(checked: Checked<A>) =>
  checked.ok ? undefined : { fields: checked.errors }

// Saves a form: its check runs again first, with what was chosen beside its
// fields (a G-code read, a spool picked) since the last try, so that a
// message left by that try never blocks the save.
export async function saveForm(form: {
  validate: (cause: "submit") => unknown
  handleSubmit: () => Promise<void>
}) {
  await form.validate("submit")
  await form.handleSubmit()
}

// A form checked when it is saved, then at each change once a save was
// refused: a corrected field loses its message, and the next save goes
// through. Spread into useAppForm's options.
export const checkedOnSubmit = <V,>(check: (value: V) => Checked<unknown>) => ({
  validationLogic: revalidateLogic({
    mode: "submit",
    modeAfterSubmission: "change"
  }),
  validators: {
    onDynamic: ({ value }: { value: V }) => fieldErrors(check(value))
  }
})
