"use client";

import { useState } from "react";
import { AttachmentField } from "@/components/shared/AttachmentField";
import { DemoForm, DemoFormNotice } from "@/components/shared/DemoForm";
import { Field, Select, TextArea, TextInput } from "@/components/shared/Field";
import {
  RFP_FIELD_ORDER,
  emptyRfp,
  validateRfp,
  type RfpField,
  type RfpValues,
} from "@/lib/rfp";
import type { HalvorsenFormOptions, HalvorsenTaxonomy } from "@/lib/types";

const LABELS: Record<RfpField, string> = {
  company: "Company",
  contactName: "Contact name",
  email: "Email",
  phone: "Phone",
  projectName: "Project name",
  sector: "Sector",
  borough: "Borough",
  deliveryMethod: "Delivery method",
  valueBand: "Value band",
  sqft: "Square footage",
  targetStart: "Target start",
  scope: "Scope of work",
  attachments: "Attachments",
};

interface Received {
  projectName: string;
  files: string[];
}

export function RfpForm({
  taxonomy,
  options,
}: {
  taxonomy: HalvorsenTaxonomy;
  options: HalvorsenFormOptions;
}) {
  const [values, setValues] = useState<RfpValues>(emptyRfp);
  const [errors, setErrors] = useState<Partial<Record<RfpField, string>>>({});
  const [received, setReceived] = useState<Received | null>(null);

  const set = <K extends RfpField>(key: K, value: RfpValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const text =
    (key: Exclude<RfpField, "attachments">) =>
    (e: { target: { value: string } }) =>
      set(key, e.target.value);

  function submit() {
    const found = validateRfp(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setReceived(null);
      return;
    }
    setReceived({
      projectName: values.projectName.trim(),
      files: values.attachments.map((a) => a.name),
    });
    setValues(emptyRfp());
  }

  const items = RFP_FIELD_ORDER.filter((k) => errors[k]).map((k) => ({
    id: k,
    message: `${LABELS[k]}: ${errors[k]}`,
  }));

  return (
    <DemoForm
      name="Request for proposal"
      onSubmit={submit}
      errors={items}
      notice={
        <DemoFormNotice show={received !== null}>
          <p className="mt-2 font-medium">
            RFP for {received?.projectName} received.
          </p>
          {received && received.files.length > 0 ? (
            <ul className="mt-2 list-disc pl-5">
              {received.files.map((f) => (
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
          About you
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
        <Field
          id="phone"
          label={LABELS.phone}
          required={false}
          error={errors.phone}
        >
          <TextInput
            type="tel"
            autoComplete="tel"
            value={values.phone}
            onChange={text("phone")}
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="font-heading mb-4 text-2xl font-bold">
          About the project
        </legend>
        <div className="sm:col-span-2">
          <Field
            id="projectName"
            label={LABELS.projectName}
            error={errors.projectName}
          >
            <TextInput
              value={values.projectName}
              onChange={text("projectName")}
            />
          </Field>
        </div>
        <Field id="sector" label={LABELS.sector} error={errors.sector}>
          <Select value={values.sector} onChange={text("sector")}>
            <option value="">Select a sector</option>
            {taxonomy.sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="borough" label={LABELS.borough} error={errors.borough}>
          <Select value={values.borough} onChange={text("borough")}>
            <option value="">Select a borough</option>
            {taxonomy.boroughs.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id="deliveryMethod"
          label={LABELS.deliveryMethod}
          error={errors.deliveryMethod}
        >
          <Select
            value={values.deliveryMethod}
            onChange={text("deliveryMethod")}
          >
            <option value="">Select a delivery method</option>
            {options.deliveryMethods.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="valueBand" label={LABELS.valueBand} error={errors.valueBand}>
          <Select value={values.valueBand} onChange={text("valueBand")}>
            <option value="">Select a value band</option>
            {taxonomy.valueBands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id="sqft"
          label={LABELS.sqft}
          required={false}
          error={errors.sqft}
        >
          <TextInput
            inputMode="numeric"
            value={values.sqft}
            onChange={text("sqft")}
          />
        </Field>
        <Field
          id="targetStart"
          label={LABELS.targetStart}
          required={false}
          error={errors.targetStart}
        >
          <TextInput
            type="month"
            value={values.targetStart}
            onChange={text("targetStart")}
          />
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="font-heading mb-4 text-2xl font-bold">
          Scope and documents
        </legend>
        <Field
          id="scope"
          label={LABELS.scope}
          hint="Programme, site constraints and key dates."
          error={errors.scope}
        >
          <TextArea value={values.scope} onChange={text("scope")} rows={6} />
        </Field>
        <AttachmentField
          id="attachments"
          label={LABELS.attachments}
          value={values.attachments}
          onChange={(next) => set("attachments", next)}
          error={errors.attachments}
        />
      </fieldset>

      <div>
        <button
          type="submit"
          className="bg-accent text-accent-fg inline-flex min-h-11 items-center px-8 py-2 font-medium"
        >
          Send RFP
        </button>
      </div>
    </DemoForm>
  );
}
