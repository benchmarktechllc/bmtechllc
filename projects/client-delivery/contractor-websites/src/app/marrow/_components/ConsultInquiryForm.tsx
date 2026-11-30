"use client";

import { useState } from "react";
import { DemoForm, DemoFormNotice } from "@/components/shared/DemoForm";
import { Field, TextArea, TextInput } from "@/components/shared/Field";
import {
  UploadPreview,
  type PhotoUpload,
} from "@/components/shared/UploadPreview";
import { formatRange } from "@/lib/estimate";
import {
  INQUIRY_FIELD_ORDER,
  emptyInquiry,
  validateInquiry,
  type InquiryField,
  type InquiryValues,
} from "@/lib/marrow-inquiry";
import { useAttachedEstimate } from "./ConsultEstimate";

const LABELS: Record<InquiryField, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  message: "About your project",
  photos: "Photos",
};

interface Received {
  name: string;
  range: string | null;
  files: string[];
}

export function ConsultInquiryForm() {
  const attached = useAttachedEstimate();
  const [values, setValues] = useState<InquiryValues>(emptyInquiry);
  const [photos, setPhotos] = useState<PhotoUpload[]>([]);
  const [errors, setErrors] = useState<Partial<Record<InquiryField, string>>>(
    {},
  );
  const [received, setReceived] = useState<Received | null>(null);

  const text =
    (key: Exclude<InquiryField, "photos">) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));

  function submit() {
    const found = validateInquiry({ ...values, photos });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setReceived(null);
      return;
    }
    setReceived({
      name: values.name.trim(),
      range:
        attached.kind === "ready"
          ? formatRange(attached.result.low, attached.result.high)
          : null,
      files: photos.map((p) => p.name),
    });
    setValues(emptyInquiry());
    setPhotos([]);
  }

  const items = INQUIRY_FIELD_ORDER.filter((k) => errors[k]).map((k) => ({
    id: k,
    message: `${LABELS[k]}: ${errors[k]}`,
  }));

  return (
    <DemoForm
      name="Consultation inquiry"
      onSubmit={submit}
      errors={items}
      notice={
        <DemoFormNotice show={received !== null}>
          <p className="mt-2 font-medium">
            Inquiry from {received?.name} received.
          </p>
          {received?.range ? (
            <p className="mt-2">Estimate attached: {received.range}</p>
          ) : null}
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
        <legend className="font-heading mb-4 text-2xl font-semibold">
          Tell us about the room
        </legend>
        <Field id="name" label={LABELS.name} error={errors.name}>
          <TextInput
            autoComplete="name"
            value={values.name}
            onChange={text("name")}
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
        <div className="sm:col-span-2">
          <Field
            id="message"
            label={LABELS.message}
            hint="The room, what you want to change and when you would like to start."
            error={errors.message}
          >
            <TextArea
              value={values.message}
              onChange={text("message")}
              rows={5}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <UploadPreview
            id="photos"
            label={LABELS.photos}
            value={photos}
            onChange={setPhotos}
            error={errors.photos}
          />
        </div>
      </fieldset>
      <div>
        <button
          type="submit"
          className="bg-accent text-accent-fg rounded-theme inline-flex min-h-11 items-center px-8 py-2 font-medium"
        >
          Send inquiry
        </button>
      </div>
    </DemoForm>
  );
}
