import {
  EMAIL_MESSAGE,
  REQUIRED_MESSAGE,
  isBlank,
  isEmail,
  isPhone,
  validateAttachments,
  type FieldErrors,
} from "./form-validation";
import type { AttachmentMeta } from "./types";

export interface RfpValues {
  company: string;
  contactName: string;
  email: string;
  phone: string;
  projectName: string;
  sector: string;
  borough: string;
  deliveryMethod: string;
  valueBand: string;
  sqft: string;
  targetStart: string;
  scope: string;
  attachments: AttachmentMeta[];
}

export type RfpField = keyof RfpValues;

/** Form order; the error summary lists errors in this order. */
export const RFP_FIELD_ORDER: RfpField[] = [
  "company",
  "contactName",
  "email",
  "phone",
  "projectName",
  "sector",
  "borough",
  "deliveryMethod",
  "valueBand",
  "sqft",
  "targetStart",
  "scope",
  "attachments",
];

export function emptyRfp(): RfpValues {
  return {
    company: "",
    contactName: "",
    email: "",
    phone: "",
    projectName: "",
    sector: "",
    borough: "",
    deliveryMethod: "",
    valueBand: "",
    sqft: "",
    targetStart: "",
    scope: "",
    attachments: [],
  };
}

const REQUIRED: RfpField[] = [
  "company",
  "contactName",
  "email",
  "projectName",
  "sector",
  "borough",
  "deliveryMethod",
  "valueBand",
  "scope",
];

export function validateRfp(v: RfpValues): FieldErrors<RfpField> {
  const e: FieldErrors<RfpField> = {};
  for (const k of REQUIRED) {
    if (isBlank(v[k] as string)) e[k] = REQUIRED_MESSAGE;
  }
  if (!e.email && !isEmail(v.email.trim())) e.email = EMAIL_MESSAGE;
  if (!e.scope && v.scope.trim().length < 20) {
    e.scope = "Describe the scope in at least 20 characters";
  }
  if (v.phone.trim() !== "" && !isPhone(v.phone)) {
    e.phone = "Enter a phone number with at least 10 digits";
  }
  if (v.sqft.trim() !== "" && !/^[1-9]\d*$/.test(v.sqft.trim())) {
    e.sqft = "Enter square footage as a whole number";
  }
  const att = validateAttachments(v.attachments);
  if (att) e.attachments = att;
  return e;
}
