import { describe, expect, it } from "vitest";
import { EMAIL_MESSAGE, REQUIRED_MESSAGE } from "@/lib/form-validation";

// Imported lazily so a missing module fails only its own tests.
const loadLib = () => import("@/lib/marrow-inquiry");

const photo = (i: number) => ({
  name: `room-${i}.jpg`,
  size: 2048,
  type: "image/jpeg",
});

async function valid() {
  const { emptyInquiry } = await loadLib();
  return {
    ...emptyInquiry(),
    name: "Priya Anand",
    email: "priya@example.com",
    phone: "",
    message: "We want to open up the kitchen and add a pantry.",
    photos: [],
  };
}

describe("emptyInquiry and field order", () => {
  it("is blank with no photos", async () => {
    const { emptyInquiry } = await loadLib();
    expect(emptyInquiry()).toEqual({
      name: "",
      email: "",
      phone: "",
      message: "",
      photos: [],
    });
  });

  it("returns a fresh object each time", async () => {
    const { emptyInquiry } = await loadLib();
    const a = emptyInquiry();
    a.photos.push(photo(1));
    expect(emptyInquiry().photos).toEqual([]);
  });

  it("lists fields in form order", async () => {
    const { INQUIRY_FIELD_ORDER } = await loadLib();
    expect(INQUIRY_FIELD_ORDER).toEqual([
      "name",
      "email",
      "phone",
      "message",
      "photos",
    ]);
  });
});

describe("validateInquiry", () => {
  it("accepts a complete inquiry with no phone and no photos", async () => {
    const { validateInquiry } = await loadLib();
    expect(validateInquiry(await valid())).toEqual({});
  });

  it("requires name, email and message", async () => {
    const { validateInquiry, emptyInquiry } = await loadLib();
    expect(validateInquiry(emptyInquiry())).toEqual({
      name: REQUIRED_MESSAGE,
      email: REQUIRED_MESSAGE,
      message: REQUIRED_MESSAGE,
    });
  });

  it("treats whitespace-only values as blank", async () => {
    const { validateInquiry } = await loadLib();
    const errors = validateInquiry({
      ...(await valid()),
      name: "   ",
      message: "  \n ",
    });
    expect(errors.name).toBe(REQUIRED_MESSAGE);
    expect(errors.message).toBe(REQUIRED_MESSAGE);
  });

  it("rejects a malformed email with the shared message", async () => {
    const { validateInquiry } = await loadLib();
    for (const email of ["priya@", "priya", "priya@example", "a b@c.de"]) {
      expect(validateInquiry({ ...(await valid()), email }).email, email).toBe(
        EMAIL_MESSAGE,
      );
    }
  });

  it("requires at least 20 characters in the message", async () => {
    const { validateInquiry } = await loadLib();
    const short = validateInquiry({ ...(await valid()), message: "Too short" });
    expect(short.message).toBe(
      "Tell us about the room in at least 20 characters",
    );
    expect(
      validateInquiry({ ...(await valid()), message: "x".repeat(19) }).message,
    ).toBe("Tell us about the room in at least 20 characters");
    expect(
      validateInquiry({ ...(await valid()), message: "x".repeat(20) }).message,
    ).toBeUndefined();
  });

  it("makes the phone optional but needs 10 digits when given", async () => {
    const { validateInquiry } = await loadLib();
    expect(
      validateInquiry({ ...(await valid()), phone: "" }).phone,
    ).toBeUndefined();
    expect(
      validateInquiry({ ...(await valid()), phone: "(212) 555-0147" }).phone,
    ).toBeUndefined();
    expect(
      validateInquiry({ ...(await valid()), phone: "555-0147" }).phone,
    ).toBe("Enter a phone number with at least 10 digits");
  });

  it("allows up to 5 photos and rejects 6", async () => {
    const { validateInquiry } = await loadLib();
    const five = Array.from({ length: 5 }, (_, i) => photo(i));
    expect(
      validateInquiry({ ...(await valid()), photos: five }).photos,
    ).toBeUndefined();
    expect(
      validateInquiry({
        ...(await valid()),
        photos: [...five, photo(6)],
      }).photos,
    ).toBe("Attach up to 5 photos");
  });

  it("reports several errors at once", async () => {
    const { validateInquiry } = await loadLib();
    const errors = validateInquiry({
      ...(await valid()),
      email: "nope",
      message: "short",
      phone: "123",
    });
    expect(Object.keys(errors).sort()).toEqual(["email", "message", "phone"]);
  });
});
