"use client";

import { useState } from "react";
import { AttachmentField } from "@/components/shared/AttachmentField";
import { DemoForm, DemoFormNotice } from "@/components/shared/DemoForm";
import {
  Choice,
  ChoiceGroup,
  Field,
  Select,
  TextInput,
} from "@/components/shared/Field";
import { toSlug } from "@/lib/filter";
import {
  SUB_FIELD_ORDER,
  emptySubcontractor,
  validateSubcontractor,
  type SubField,
  type SubcontractorValues,
} from "@/lib/subcontractor";
import type { HalvorsenFormOptions, HalvorsenTaxonomy } from "@/lib/types";

const LABELS: Record<SubField, string> = {
  company: "Company",
  contactName: "Contact name",
  email: "Email",
  phone: "Phone",
  trades: "Trades",
  licenseNumber: "License number",
  glLimit: "General liability limit",
  workersComp: "Workers' compensation",
  insuranceExpiry: "Insurance expiry",
  unionStatus: "Union status",
  crewSize: "Crew size",
  boroughs: "Boroughs served",
  attachments: "Insurance certificate and licenses",
};

const WORKERS_COMP = [
  { value: "yes", label: "Yes, policy in force" },
  { value: "no", label: "No policy yet" },
];

function localISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toggle(list: string[], value: string, on: boolean): string[] {
  return on
    ? [...list.filter((v) => v !== value), value]
    : list.filter((v) => v !== value);
}

export function SubcontractorForm({
  taxonomy,
  options,
}: {
  taxonomy: HalvorsenTaxonomy;
  options: HalvorsenFormOptions;
}) {
  const [values, setValues] = useState<SubcontractorValues>(emptySubcontractor);
  const [errors, setErrors] = useState<Partial<Record<SubField, string>>>({});
  const [received, setReceived] = useState<string[] | null>(null);

  const text =
    (key: Exclude<SubField, "trades" | "boroughs" | "attachments">) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));

  function submit() {
    // Read the date here, never during render.
    const found = validateSubcontractor(values, localISODate(new Date()));
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setReceived(null);
      return;
    }
    setReceived(values.attachments.map((a) => a.name));
    setValues(emptySubcontractor());
  }

  const items = SUB_FIELD_ORDER.filter((k) => errors[k]).map((k) => ({
    id: k,
    message: `${LABELS[k]}: ${errors[k]}`,
  }));

  return (
    <DemoForm
      name="Subcontractor registration"
      onSubmit={submit}
      errors={items}
      notice={
        <DemoFormNotice show={received !== null}>
          <p className="mt-2 font-medium">Registration received.</p>
          {received && received.length > 0 ? (
            <ul className="mt-2 list-disc pl-5">
              {received.map((f) => (
                <li key={f} className="break-all">
                  {f}
                </li>
              ))}
            </ul>
          ) : null}
        </DemoFormNotice>
      }
    >
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="font-heading mb-4 text-2xl font-bold">
          Company and contact
        </legend>
        <Field id="company" label={LABELS.company} error={errors.company}>
          <TextInput
            autoComplete="organization"
            value={values.company}
            onChange={text("company")}
          />
        </Field>
        <Field
          id="contactName"
          label={LABELS.contactName}
          error={errors.contactName}
        >
          <TextInput
            autoComplete="name"
            value={values.contactName}
            onChange={text("contactName")}
          />
        </Field>
        <Field id="email" label={LABELS.email} error={errors.email}>
          <TextInput
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={text("email")}
          />
        </Field>
        <Field id="phone" label={LABELS.phone} error={errors.phone}>
          <TextInput
            type="tel"
            autoComplete="tel"
            value={values.phone}
            onChange={text("phone")}
          />
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="font-heading mb-4 text-2xl font-bold">
          Trade and licensing
        </legend>
        <ChoiceGroup id="trades" legend={LABELS.trades} error={errors.trades}>
          {options.trades.map((t) => (
            <Choice
              key={t.value}
              value={t.value}
              label={t.label}
              checked={values.trades.includes(t.value)}
              onChange={(on) =>
                setValues((v) => ({
                  ...v,
                  trades: toggle(v.trades, t.value, on),
                }))
              }
            />
          ))}
        </ChoiceGroup>
        <Field
          id="licenseNumber"
          label={LABELS.licenseNumber}
          error={errors.licenseNumber}
        >
          <TextInput
            value={values.licenseNumber}
            onChange={text("licenseNumber")}
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="font-heading mb-4 text-2xl font-bold">
          Insurance and workforce
        </legend>
        <Field id="glLimit" label={LABELS.glLimit} error={errors.glLimit}>
          <Select value={values.glLimit} onChange={text("glLimit")}>
            <option value="">Select a limit</option>
            {options.glLimits.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id="workersComp"
          label={LABELS.workersComp}
          error={errors.workersComp}
        >
          <Select value={values.workersComp} onChange={text("workersComp")}>
            <option value="">Select an answer</option>
            {WORKERS_COMP.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id="insuranceExpiry"
          label={LABELS.insuranceExpiry}
          error={errors.insuranceExpiry}
        >
          <TextInput
            type="date"
            value={values.insuranceExpiry}
            onChange={text("insuranceExpiry")}
          />
        </Field>
        <Field
          id="unionStatus"
          label={LABELS.unionStatus}
          error={errors.unionStatus}
        >
          <Select value={values.unionStatus} onChange={text("unionStatus")}>
            <option value="">Select a status</option>
            {options.unionStatuses.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="crewSize" label={LABELS.crewSize} error={errors.crewSize}>
          <TextInput
            inputMode="numeric"
            value={values.crewSize}
            onChange={text("crewSize")}
          />
        </Field>
      </fieldset>

      <ChoiceGroup
        id="boroughs"
        legend={LABELS.boroughs}
        error={errors.boroughs}
      >
        {taxonomy.boroughs.map((b) => {
          const value = toSlug(b);
          return (
            <Choice
              key={value}
              value={value}
              label={b}
              checked={values.boroughs.includes(value)}
              onChange={(on) =>
                setValues((v) => ({
                  ...v,
                  boroughs: toggle(v.boroughs, value, on),
                }))
              }
            />
          );
        })}
      </ChoiceGroup>

      <div>
        <AttachmentField
          id="attachments"
          label={LABELS.attachments}
          value={values.attachments}
          onChange={(next) => setValues((v) => ({ ...v, attachments: next }))}
          error={errors.attachments}
        />
      </div>

      <div>
        <button
          type="submit"
          className="bg-accent text-accent-fg inline-flex min-h-11 items-center px-8 py-2 font-medium"
        >
          Register
        </button>
      </div>
    </DemoForm>
  );
}
