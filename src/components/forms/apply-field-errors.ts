import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

/** Sunucudan dönen alan hatalarını React Hook Form alanlarına işler. */
export function applyFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, fieldErrors?: Record<string, string[]>) {
  if (!fieldErrors) return;
  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (messages?.[0]) form.setError(field as Path<T>, { type: "server", message: messages[0] });
  }
}
