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
import { isISODate } from "./slots";

export interface SubcontractorValues {
  company: string;
  contactName: string;
  email: string;
  phone: string;
  trades: string[];
  licenseNumber: string;
  glLimit: string;
  workersComp: string;
  insuranceExpiry: string;
  unionStatus: string;
  crewSize: string;
  boroughs: string[];
  attachments: AttachmentMeta[];
}

export type SubField = keyof SubcontractorValues;

export const SUB_FIELD_ORDER: SubField[] = [
  "company",
  "contactName",
  "email",
  "phone",
  "trades",
  "licenseNumber",
  "glLimit",
  "workersComp",
  "insuranceExpiry",
  "unionStatus",
  "crewSize",
  "boroughs",
  "attachments",
];

export function emptySubcontractor(): SubcontractorValues {
  return {
    company: "",
    contactName: "",
    email: "",
    phone: "",
    trades: [],
    licenseNumber: "",
    glLimit: "",
    workersComp: "",
    insuranceExpiry: "",
    unionStatus: "",
    crewSize: "",
    boroughs: [],
    attachments: [],
  };
}

const TEXT_REQUIRED: SubField[] = [
  "company",
  "contactName",
  "email",
  "phone",
  "licenseNumber",
  "glLimit",
  "workersComp",
  "insuranceExpiry",
  "unionStatus",
  "crewSize",
];

/** `todayISO` is injected (YYYY-MM-DD) so this stays deterministic. */
export function validateSubcontractor(
  v: SubcontractorValues,
  todayISO: string,
): FieldErrors<SubField> {
  const e: FieldErrors<SubField> = {};
  for (const k of TEXT_REQUIRED) {
    if (isBlank(v[k] as string)) e[k] = REQUIRED_MESSAGE;
  }
  if (v.trades.length === 0) e.trades = "Select at least one trade";
  if (v.boroughs.length === 0) e.boroughs = "Select at least one borough";
  if (!e.email && !isEmail(v.email.trim())) e.email = EMAIL_MESSAGE;
  if (!e.phone && !isPhone(v.phone)) {
    e.phone = "Enter a phone number with at least 10 digits";
  }
  if (!e.insuranceExpiry) {
    const d = v.insuranceExpiry.trim();
    if (!isISODate(d)) e.insuranceExpiry = "Enter a valid date";
    else if (d <= todayISO)
      e.insuranceExpiry = "Insurance must be valid past today";
  }
  if (!e.crewSize) {
    const c = v.crewSize.trim();
    const n = Number(c);
    if (!/^\d+$/.test(c) || n < 1 || n > 500) {
      e.crewSize = "Enter a crew size from 1 to 500";
    }
  }
  const att = validateAttachments(v.attachments);
  if (att) e.attachments = att;
  return e;
}
