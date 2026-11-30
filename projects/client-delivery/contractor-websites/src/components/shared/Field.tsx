"use client";

import {
  createContext,
  useContext,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

interface FieldState {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldState | null>(null);

function useField(): FieldState {
  const ctx = useContext(FieldContext);
  if (!ctx) throw new Error("Form controls must be inside Field");
  return ctx;
}

const CONTROL =
  "border-border bg-bg text-fg rounded-theme aria-invalid:border-danger min-h-11 w-full border px-3 py-2 text-base";

function describedByIds(id: string, hint: boolean, error: boolean) {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return ids || undefined;
}

/**
 * Label, optional hint and error message around one control. Fields are required
 * unless `required={false}`, which is shown as "optional" beside the label.
 */
export function Field({
  id,
  label,
  hint,
  error,
  required = true,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const state: FieldState = {
    id,
    describedBy: describedByIds(id, !!hint, !!error),
    invalid: !!error,
    required,
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {required ? null : <span className="text-muted text-sm">optional</span>}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
      <FieldContext.Provider value={state}>{children}</FieldContext.Provider>
      {error ? (
        <p id={`${id}-error`} className="text-danger text-sm">
          <span className="sr-only">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "className" | "required"
>;

export function TextInput(props: InputProps) {
  const f = useField();
  return (
    <input
      {...props}
      id={f.id}
      required={f.required}
      aria-invalid={f.invalid ? "true" : undefined}
      aria-describedby={f.describedBy}
      className={CONTROL}
    />
  );
}

export function TextArea(
  props: Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    "id" | "className" | "required"
  >,
) {
  const f = useField();
  return (
    <textarea
      {...props}
      id={f.id}
      required={f.required}
      aria-invalid={f.invalid ? "true" : undefined}
      aria-describedby={f.describedBy}
      className={`${CONTROL} min-h-32`}
    />
  );
}

export function Select(
  props: Omit<
    SelectHTMLAttributes<HTMLSelectElement>,
    "id" | "className" | "required"
  >,
) {
  const f = useField();
  return (
    <select
      {...props}
      id={f.id}
      required={f.required}
      aria-invalid={f.invalid ? "true" : undefined}
      aria-describedby={f.describedBy}
      className={CONTROL}
    />
  );
}

/** A fieldset of checkboxes or radios with a legend, hint and error. */
export function ChoiceGroup({
  id,
  legend,
  hint,
  error,
  children,
}: {
  id: string;
  legend: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset
      id={id}
      aria-describedby={describedByIds(id, !!hint, !!error)}
      className="flex min-w-0 flex-col gap-1.5"
    >
      <legend className="font-medium">{legend}</legend>
      {hint ? (
        <p id={`${id}-hint`} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
      <div className="grid gap-x-6 sm:grid-cols-2">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="text-danger text-sm">
          <span className="sr-only">Error: </span>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function Choice({
  type = "checkbox",
  name,
  value,
  label,
  checked,
  onChange,
}: {
  type?: "checkbox" | "radio";
  name?: string;
  value: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-accent size-5 shrink-0"
      />
      <span>{label}</span>
    </label>
  );
}
