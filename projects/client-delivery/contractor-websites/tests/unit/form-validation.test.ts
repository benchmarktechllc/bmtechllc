import { describe, expect, it } from "vitest";
import {
  MAX_ATTACHMENTS,
  isEmail,
  isPhone,
  validateAttachments,
} from "@/lib/form-validation";
import {
  RFP_FIELD_ORDER,
  emptyRfp,
  validateRfp,
  type RfpValues,
} from "@/lib/rfp";
import {
  SUB_FIELD_ORDER,
  emptySubcontractor,
  validateSubcontractor,
  type SubcontractorValues,
} from "@/lib/subcontractor";

const TODAY = "2026-12-07";

describe("isEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isEmail("name@company.com")).toBe(true);
    expect(isEmail("pm@halvorsen.example")).toBe(true);
  });

  it("rejects incomplete or spaced addresses", () => {
    expect(isEmail("pm@")).toBe(false);
    expect(isEmail("@company.com")).toBe(false);
    expect(isEmail("name company@x.com")).toBe(false);
    expect(isEmail("")).toBe(false);
  });
});

describe("isPhone", () => {
  it("needs at least 10 digits, ignoring punctuation", () => {
    expect(isPhone("(212) 555-0147")).toBe(true);
    expect(isPhone("+1 212 555 0147")).toBe(true);
    expect(isPhone("2125550147")).toBe(true);
  });

  it("rejects short numbers", () => {
    expect(isPhone("555-0147")).toBe(false);
    expect(isPhone("212 555 01")).toBe(false);
    expect(isPhone("")).toBe(false);
  });
});

describe("validateAttachments", () => {
  const files = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ name: `f${i}.pdf`, size: 10 }));

  it("allows up to the maximum", () => {
    expect(MAX_ATTACHMENTS).toBe(10);
    expect(validateAttachments(files(0))).toBeFalsy();
    expect(validateAttachments(files(10))).toBeFalsy();
  });

  it("rejects more than 10 files", () => {
    expect(validateAttachments(files(11))).toBe("Attach up to 10 files");
  });
});

function validRfp(): RfpValues {
  return {
    ...emptyRfp(),
    company: "Northgate Health Partners",
    contactName: "Dana Whitfield",
    email: "dana@northgate.example",
    projectName: "Harbor Test Pavilion",
    sector: "Healthcare",
    borough: "Brooklyn",
    deliveryMethod: "cm-at-risk",
    valueBand: "150m",
    scope: "Ground-up medical pavilion with a phased turnover.",
  };
}

describe("emptyRfp", () => {
  it("starts with blank text and no attachments", () => {
    const v = emptyRfp();
    expect(v.company).toBe("");
    expect(v.scope).toBe("");
    expect(v.attachments).toEqual([]);
  });
});

describe("validateRfp", () => {
  const REQUIRED = [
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

  it("a valid form has no errors", () => {
    expect(validateRfp(validRfp())).toEqual({});
  });

  it("an empty form reports exactly the 9 required fields", () => {
    expect(Object.keys(validateRfp(emptyRfp())).sort()).toEqual(
      [...REQUIRED].sort(),
    );
  });

  it("treats whitespace-only text as missing", () => {
    const errors = validateRfp({ ...validRfp(), company: "   " });
    expect(errors.company).toBeTruthy();
  });

  it("optional fields may stay blank", () => {
    const errors = validateRfp({
      ...validRfp(),
      phone: "",
      sqft: "",
      targetStart: "",
    });
    expect(errors).toEqual({});
  });

  it("rejects a malformed email with the specified message", () => {
    expect(validateRfp({ ...validRfp(), email: "pm@" }).email).toBe(
      "Enter an email address like name@company.com",
    );
  });

  it("rejects a scope under 20 characters with the specified message", () => {
    expect(validateRfp({ ...validRfp(), scope: "Too short" }).scope).toBe(
      "Describe the scope in at least 20 characters",
    );
  });

  it("rejects more than 10 attachments", () => {
    const attachments = Array.from({ length: 11 }, (_, i) => ({
      name: `f${i}.pdf`,
      size: 1,
    }));
    expect(validateRfp({ ...validRfp(), attachments }).attachments).toBe(
      "Attach up to 10 files",
    );
  });

  it("RFP_FIELD_ORDER covers every required field", () => {
    for (const key of REQUIRED) expect(RFP_FIELD_ORDER).toContain(key);
    expect(new Set(RFP_FIELD_ORDER).size).toBe(RFP_FIELD_ORDER.length);
  });
});

function validSub(): SubcontractorValues {
  return {
    ...emptySubcontractor(),
    company: "Ironbridge Mechanical",
    contactName: "Priya Raman",
    email: "priya@ironbridge.example",
    phone: "(212) 555-0147",
    trades: ["mechanical"],
    licenseNumber: "LIC-2041-77",
    glLimit: "2m",
    workersComp: "yes",
    insuranceExpiry: "2027-06-30",
    unionStatus: "union",
    crewSize: "12",
    boroughs: ["brooklyn"],
  };
}

describe("emptySubcontractor", () => {
  it("starts blank with empty selections", () => {
    const v = emptySubcontractor();
    expect(v.company).toBe("");
    expect(v.trades).toEqual([]);
    expect(v.boroughs).toEqual([]);
  });
});

describe("validateSubcontractor", () => {
  const REQUIRED = [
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
  ];

  it("a valid registration has no errors", () => {
    expect(validateSubcontractor(validSub(), TODAY)).toEqual({});
  });

  it("an empty registration reports exactly the 12 required fields", () => {
    expect(
      Object.keys(validateSubcontractor(emptySubcontractor(), TODAY)).sort(),
    ).toEqual([...REQUIRED].sort());
  });

  it("rejects an expiry on or before today", () => {
    const msg = "Insurance must be valid past today";
    expect(
      validateSubcontractor({ ...validSub(), insuranceExpiry: TODAY }, TODAY)
        .insuranceExpiry,
    ).toBe(msg);
    expect(
      validateSubcontractor(
        { ...validSub(), insuranceExpiry: "2026-12-06" },
        TODAY,
      ).insuranceExpiry,
    ).toBe(msg);
  });

  it("accepts an expiry the day after today", () => {
    expect(
      validateSubcontractor(
        { ...validSub(), insuranceExpiry: "2026-12-08" },
        TODAY,
      ),
    ).toEqual({});
  });

  it("rejects a malformed expiry date", () => {
    expect(
      validateSubcontractor(
        { ...validSub(), insuranceExpiry: "not-a-date" },
        TODAY,
      ).insuranceExpiry,
    ).toBeTruthy();
  });

  it("rejects crew sizes 0, 501 and abc", () => {
    for (const crewSize of ["0", "501", "abc"]) {
      expect(
        validateSubcontractor({ ...validSub(), crewSize }, TODAY).crewSize,
        crewSize,
      ).toBeTruthy();
    }
  });

  it("accepts crew sizes 1, 12 and 500", () => {
    for (const crewSize of ["1", "12", "500"]) {
      expect(
        validateSubcontractor({ ...validSub(), crewSize }, TODAY).crewSize,
        crewSize,
      ).toBeUndefined();
    }
  });

  it("requires at least one trade and one borough", () => {
    const errors = validateSubcontractor(
      { ...validSub(), trades: [], boroughs: [] },
      TODAY,
    );
    expect(errors.trades).toBeTruthy();
    expect(errors.boroughs).toBeTruthy();
  });

  it("rejects a malformed email and a short phone", () => {
    const errors = validateSubcontractor(
      { ...validSub(), email: "pm@", phone: "555-0147" },
      TODAY,
    );
    expect(errors.email).toBe("Enter an email address like name@company.com");
    expect(errors.phone).toBeTruthy();
  });

  it("SUB_FIELD_ORDER covers every required field", () => {
    for (const key of REQUIRED) expect(SUB_FIELD_ORDER).toContain(key);
    expect(new Set(SUB_FIELD_ORDER).size).toBe(SUB_FIELD_ORDER.length);
  });
});
