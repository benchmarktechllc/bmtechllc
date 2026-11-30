import {
  EMAIL_MESSAGE,
  REQUIRED_MESSAGE,
  isBlank,
  isEmail,
  isPhone,
  type FieldErrors,
} from "./form-validation";
import type { PhotoMeta } from "./types";
import { MAX_PHOTOS } from "./uploads";

export interface InquiryValues {
  name: string;
  email: string;
  phone: string;
  message: string;
  photos: PhotoMeta[];
}

export type InquiryField = keyof InquiryValues;

/** Form order; the error summary lists errors in this order. */
export const INQUIRY_FIELD_ORDER: InquiryField[] = [
  "name",
  "email",
  "phone",
  "message",
  "photos",
];

export function emptyInquiry(): InquiryValues {
  return { name: "", email: "", phone: "", message: "", photos: [] };
}

export function validateInquiry(v: InquiryValues): FieldErrors<InquiryField> {
  const e: FieldErrors<InquiryField> = {};
  if (isBlank(v.name)) e.name = REQUIRED_MESSAGE;
  if (isBlank(v.email)) e.email = REQUIRED_MESSAGE;
  else if (!isEmail(v.email.trim())) e.email = EMAIL_MESSAGE;
  if (isBlank(v.message)) e.message = REQUIRED_MESSAGE;
  else if (v.message.trim().length < 20) {
    e.message = "Tell us about the room in at least 20 characters";
  }
  if (v.phone.trim() !== "" && !isPhone(v.phone)) {
    e.phone = "Enter a phone number with at least 10 digits";
  }
  if (v.photos.length > MAX_PHOTOS) {
    e.photos = `Attach up to ${MAX_PHOTOS} photos`;
  }
  return e;
}
