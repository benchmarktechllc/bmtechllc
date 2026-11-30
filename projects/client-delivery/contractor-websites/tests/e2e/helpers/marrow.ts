import { expect, type Locator, type Page } from "@playwright/test";
import { TRANSPARENT_PNG } from "./tiles";

/** Noon UTC keeps the browser-local date at Dec 7 or 8 in every timezone used here. */
export const NOW = new Date("2026-12-07T12:00:00Z");
export const THU_11 = "Thu, Dec 10 at 11:00";
export const BOOKINGS_KEY = "demo:marrow:bookings";
export const INQUIRY_FORM = "Consultation inquiry";
export const PHOTOS_HINT =
  "JPEG, PNG or WebP, up to 10 MB each, up to 5 photos. Previews stay in this browser; nothing is uploaded.";

/** Accent #22418b and accent-fg #ffffff as computed colors. */
export const ACCENT_RGB = "rgb(34, 65, 139)";
export const ACCENT_FG_RGB = "rgb(255, 255, 255)";

// ---- shared locators -------------------------------------------------------

export const header = (page: Page): Locator => page.getByRole("banner");

export const calendar = (page: Page): Locator =>
  page.getByRole("region", { name: "Book a consultation", exact: true });

export const slot = (page: Page, name: string): Locator =>
  calendar(page).getByRole("button", { name, exact: true });

export const resetButton = (page: Page): Locator =>
  page
    .getByRole("region", { name: "Demo banner" })
    .getByRole("button", { name: "Reset demo" });

// ---- before/after slider ---------------------------------------------------

export const sliders = (page: Page): Locator => page.getByRole("slider");

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The slider's frame: its nearest ancestor with `touch-action: pan-y`, in viewport coordinates. */
export async function frameBox(slider: Locator): Promise<Box> {
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.evaluate((el) => {
    let n: HTMLElement | null = el as HTMLElement;
    while (n) {
      if (getComputedStyle(n).touchAction === "pan-y") {
        const r = n.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      n = n.parentElement;
    }
    return null;
  });
  expect(
    box,
    "an ancestor of the slider has touch-action: pan-y",
  ).not.toBeNull();
  return box as Box;
}

export async function centerOf(
  locator: Locator,
): Promise<{ x: number; y: number }> {
  const b = await locator.boundingBox();
  expect(b, "bounding box").not.toBeNull();
  return { x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 };
}

export const valueOf = async (slider: Locator): Promise<number> =>
  Number(await slider.getAttribute("aria-valuenow"));

/** Touch drag through CDP so the page sees real touch pointer events. */
export async function touchDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 10,
): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    x?: number,
    y?: number,
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: y as number }],
    });
  await touch("touchStart", from.x, from.y);
  for (let i = 1; i <= steps; i++) {
    await touch(
      "touchMove",
      from.x + ((to.x - from.x) * i) / steps,
      from.y + ((to.y - from.y) * i) / steps,
    );
  }
  await touch("touchEnd");
  await cdp.detach();
}

// ---- gallery ---------------------------------------------------------------

export const tablist = (page: Page): Locator =>
  page.getByRole("tablist", { name: "Gallery categories" });
export const tab = (page: Page, name: string): Locator =>
  tablist(page).getByRole("tab", { name, exact: true });
export const lightbox = (page: Page): Locator =>
  page.getByRole("dialog", { name: "Photo viewer" });

// ---- estimator -------------------------------------------------------------

export const estimator = (page: Page): Locator =>
  page.getByRole("region", { name: "Renovation cost estimator" });
export const resultRegion = (page: Page): Locator =>
  page.getByRole("region", { name: "Estimate", exact: true });
export const roomSelect = (page: Page): Locator =>
  estimator(page).getByLabel("Room type", { exact: true });
export const sqftInput = (page: Page): Locator =>
  estimator(page).getByLabel("Size (sq ft)", { exact: true });
export const tierRadio = (page: Page, tier: string): Locator =>
  estimator(page).getByRole("radio", { name: tier });
/** Option checkboxes are named by their label, which may also show the price. */
export const optionBox = (page: Page, label: string): Locator =>
  estimator(page).getByRole("checkbox", {
    name: new RegExp(`^${label}`),
  });
export const handoffLink = (page: Page): Locator =>
  page.getByRole("link", { name: "Book a consultation with this estimate" });

export interface EstimateBody {
  roomType: string;
  sqft: unknown;
  tier: string;
  options: string[];
}

/** Records the JSON body of every POST /api/sim/estimate made from now on. */
export function trackEstimateRequests(page: Page): EstimateBody[] {
  const seen: EstimateBody[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().endsWith("/api/sim/estimate")) {
      seen.push(JSON.parse(req.postData() ?? "null"));
    }
  });
  return seen;
}

// ---- consult page ----------------------------------------------------------

export const attachedEstimate = (page: Page): Locator =>
  page.getByRole("region", { name: "Your estimate" });

/** The notice region that carries the inquiry confirmation (the page has two status regions). */
export const inquiryNotice = (page: Page, name: string): Locator =>
  page
    .getByRole("status")
    .filter({ hasText: `Inquiry from ${name} received.` });

// ---- image files for setInputFiles ----------------------------------------

export interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export const pngFile = (name: string): UploadFile => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from(TRANSPARENT_PNG, "base64"),
});

export const pngFiles = (names: string[]): UploadFile[] => names.map(pngFile);

export const textFile = (name: string): UploadFile => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from("not an image"),
});

/** A JPEG-typed file of exactly `bytes` bytes (content is not a real JPEG; only type and size matter). */
export const jpegOfSize = (name: string, bytes: number): UploadFile => ({
  name,
  mimeType: "image/jpeg",
  buffer: Buffer.alloc(bytes),
});

export const TEN_MB = 10 * 1024 * 1024;
