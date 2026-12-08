// Intake validation and lead payload. Messages are locked (I1, I2).
export interface IntakeStep1 { text: string; industry: string }
export interface IntakeStep2 { name: string; email: string; company: string }
export interface IntakeStep3 { timeline: string; teamSize: string; heardFrom: string }
export type IntakeData = IntakeStep1 & IntakeStep2 & IntakeStep3;
export type IntakeField = keyof IntakeData;
export type IntakeErrors = Partial<Record<IntakeField, string>>;

export const MIN_NEED_CHARS = 15;
export const MESSAGES = {
  text: "Tell us a bit more, at least 15 characters",
  name: "Enter your name",
  emailEmpty: "Enter your work email",
  emailInvalid: "Enter a valid email address",
  company: "Enter your company",
} as const;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const timelineOptions = ["This quarter", "Within 6 months", "Just exploring"] as const;
export const teamSizeOptions = ["1 to 10", "11 to 50", "51 to 200", "More than 200", "Not sure yet"] as const;

export const INITIAL_INTAKE: IntakeData = { text: "", industry: "", name: "", email: "", company: "", timeline: "", teamSize: "", heardFrom: "" };

export interface ValidateOptions { /** Default false: Company is optional (the lead is saved at name + email). */ companyRequired?: boolean }

export function validateField(field: IntakeField, data: IntakeData, opts: ValidateOptions = {}): string | undefined {
  switch (field) {
    case "text": return data.text.trim().length < MIN_NEED_CHARS ? MESSAGES.text : undefined;
    case "name": return data.name.trim() ? undefined : MESSAGES.name;
    case "email": {
      const e = data.email.trim();
      if (!e) return MESSAGES.emailEmpty;
      return EMAIL_RE.test(e) ? undefined : MESSAGES.emailInvalid;
    }
    case "company": return opts.companyRequired !== true || data.company.trim() ? undefined : MESSAGES.company;
    default: return undefined;
  }
}

export const STEP_FIELDS: Record<1 | 2 | 3, IntakeField[]> = {
  1: ["text"],
  2: ["name", "email", "company"],
  3: [],
};

export function validateStep(step: 1 | 2 | 3, data: IntakeData, opts: ValidateOptions = {}): IntakeErrors {
  const errors: IntakeErrors = {};
  for (const f of STEP_FIELDS[step]) {
    const m = validateField(f, data, opts);
    if (m) errors[f] = m;
  }
  return errors;
}

export function firstErrorField(step: 1 | 2 | 3, errors: IntakeErrors): IntakeField | null {
  return STEP_FIELDS[step].find((f) => errors[f]) ?? null;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

export interface LeadPayload {
  /** Local lead id; the optional details form updates the same lead. */
  id?: string;
  variant: string;
  answers: { need: string; industry: string; name: string; email: string; company: string; timeline: string; teamSize: string; heardFrom: string };
  assessment?: unknown;
  roi?: unknown;
  utm: Record<string, string>;
  savedAt: number;
  /** Set when the optional details (timeline, team size, heard-from) were added after the save. */
  detailsAt?: number;
}
