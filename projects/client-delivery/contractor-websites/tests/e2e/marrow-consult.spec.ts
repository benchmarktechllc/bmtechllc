import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  errorSummary,
  field,
  formReady,
  submitButton,
  trackMutations,
} from "./helpers/forms";
import {
  expectDemoBanner,
  expectSimulatedBadge,
  expectSimulatedNotice,
} from "./helpers/labels";
import {
  BOOKINGS_KEY,
  INQUIRY_FORM,
  NOW,
  PHOTOS_HINT,
  THU_11,
  TEN_MB,
  attachedEstimate,
  calendar,
  inquiryNotice,
  jpegOfSize,
  pngFile,
  pngFiles,
  resetButton,
  slot,
  textFile,
} from "./helpers/marrow";
import { HANDOFF_QUERY, HEATED_RANGE } from "./helpers/marrow-data";

const NAME = "Priya Anand";
const MESSAGE = "We want to open up the kitchen and add a pantry.";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

async function open(page: Page, query = HANDOFF_QUERY): Promise<Locator> {
  await page.goto(query ? `/marrow/consult?${query}` : "/marrow/consult");
  await expectDemoBanner(page);
  return formReady(page, INQUIRY_FORM);
}

async function fillInquiry(f: Locator): Promise<void> {
  await field(f, "Name").fill(NAME);
  await field(f, "Email").fill("priya@example.com");
  await field(f, "About your project").fill(MESSAGE);
}

const previews = (f: Locator) => f.locator('img[src^="blob:"]');

test.describe("marrow consult: page and attached estimate", () => {
  test("has the h1, the estimate region, the calendar and the inquiry form", async ({
    page,
  }) => {
    const f = await open(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Book a consultation" }),
    ).toBeVisible();
    await expect(attachedEstimate(page)).toBeVisible();
    await expect(calendar(page)).toBeVisible();
    await expect(f).toBeVisible();
  });

  test("the handoff query shows the estimate range", async ({ page }) => {
    await open(page);
    await expect(attachedEstimate(page)).toContainText(HEATED_RANGE);
  });

  test("with no query it says no estimate is attached and links to the estimator", async ({
    page,
  }) => {
    await open(page, "");
    const region = attachedEstimate(page);
    await expect(region).toContainText("No estimate attached.");
    await expect(region).not.toContainText("$");
    await expect(
      region.getByRole("link", { name: "Get an estimate" }),
    ).toHaveAttribute("href", "/marrow/estimate");
  });

  for (const [name, query] of [
    ["an unknown tier", "room=primary-bath&sqft=120&tier=gold"],
    ["a size below the range", "room=primary-bath&sqft=5&tier=premium"],
    [
      "an option that does not apply to the room",
      "room=kitchen&sqft=120&tier=premium&options=steam-shower",
    ],
  ] as const) {
    test(`a tampered link (${name}) says the estimate link is incomplete, shows no amount, and the form still submits`, async ({
      page,
    }) => {
      const f = await open(page, query);
      const region = attachedEstimate(page);
      await expect(region).toContainText("This estimate link is incomplete.");
      await expect(region).not.toContainText("$");

      await fillInquiry(f);
      await submitButton(f).click();
      const notice = inquiryNotice(page, NAME);
      await expect(notice).toBeVisible();
      await expect(notice).not.toContainText("Estimate attached");
    });
  }
});

test.describe("marrow consult: calendar", () => {
  test("shows a Simulated badge on the calendar", async ({ page }) => {
    await open(page);
    await expectSimulatedBadge(calendar(page));
  });

  test("booking Thu Dec 10 at 11:00 ends in a Simulated notice inside the calendar", async ({
    page,
  }) => {
    await open(page);
    await slot(page, THU_11).click();
    await calendar(page)
      .getByRole("button", { name: "Confirm booking" })
      .click();
    const status = calendar(page).getByRole("status");
    await expect(status).toContainText(
      "Simulated: nothing was sent or stored outside this browser.",
    );
    await expect(status).toContainText(THU_11);
    await expect(slot(page, THU_11)).toHaveCount(0);
    const stored = await page.evaluate(
      (k) => localStorage.getItem(k),
      BOOKINGS_KEY,
    );
    expect(JSON.parse(stored ?? "null")).toEqual(["2026-12-10T11:00"]);
  });

  test("Reset demo restores the booked slot", async ({ page }) => {
    await open(page);
    await slot(page, THU_11).click();
    await calendar(page)
      .getByRole("button", { name: "Confirm booking" })
      .click();
    await expect(slot(page, THU_11)).toHaveCount(0);
    await expect(resetButton(page)).toBeEnabled();
    await Promise.all([page.waitForEvent("load"), resetButton(page).click()]);
    await expect(slot(page, THU_11)).toBeVisible();
  });

  test("offers no times on the 2026-12-17 blackout day", async ({ page }) => {
    await open(page);
    await expect(slot(page, THU_11)).toBeVisible();
    await expect(
      calendar(page).getByRole("button", { name: /^Thu, Dec 17 at/ }),
    ).toHaveCount(0);
  });
});

test.describe("marrow consult: inquiry form", () => {
  test("the empty submit lists Name, Email and About your project in an error summary", async ({
    page,
  }) => {
    const f = await open(page);
    await submitButton(f).click();
    const summary = errorSummary(page);
    await expect(summary).toBeVisible();
    await expect(summary.getByRole("link")).toHaveCount(3);
    await expect(summary).toContainText("Name");
    await expect(summary).toContainText("Email");
    await expect(summary).toContainText("About your project");
    for (const label of ["Name", "Email", "About your project"]) {
      await expect(field(f, label), label).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    }
    await expect(
      page.getByText("This field is required").first(),
    ).toBeVisible();
  });

  test("a short message shows the exact message", async ({ page }) => {
    const f = await open(page);
    await fillInquiry(f);
    await field(f, "About your project").fill("Too short");
    await submitButton(f).click();
    await expect(
      f.getByText("Tell us about the room in at least 20 characters").first(),
    ).toBeVisible();
  });

  test("a bad phone number shows the exact message", async ({ page }) => {
    const f = await open(page);
    await fillInquiry(f);
    await field(f, "Phone").fill("555-0147");
    await submitButton(f).click();
    await expect(
      f.getByText("Enter a phone number with at least 10 digits").first(),
    ).toBeVisible();
  });

  test("the photos input carries a Simulated badge and says nothing is uploaded", async ({
    page,
  }) => {
    const f = await open(page);
    await expectSimulatedBadge(f);
    await expect(f.getByText(PHOTOS_HINT)).toBeVisible();
    await expect(f.getByText("nothing is uploaded")).toBeVisible();
    await expect(field(f, "Photos")).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp",
    );
  });

  test("two PNGs show two blob: previews with alt text naming each file", async ({
    page,
  }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles(
      pngFiles(["kitchen.png", "bath.png"]),
    );
    await expect(previews(f)).toHaveCount(2);
    await expect(
      f.getByRole("img", { name: "Preview of kitchen.png" }),
    ).toBeVisible();
    await expect(
      f.getByRole("img", { name: "Preview of bath.png" }),
    ).toBeVisible();
    await expect(
      f.getByRole("img", { name: "Preview of kitchen.png" }),
    ).toHaveAttribute("src", /^blob:/);
  });

  test("Remove takes a photo away", async ({ page }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles(
      pngFiles(["kitchen.png", "bath.png"]),
    );
    await expect(previews(f)).toHaveCount(2);
    await f.getByRole("button", { name: "Remove kitchen.png" }).click();
    await expect(previews(f)).toHaveCount(1);
    await expect(
      f.getByRole("img", { name: "Preview of kitchen.png" }),
    ).toHaveCount(0);
    await expect(
      f.getByRole("img", { name: "Preview of bath.png" }),
    ).toBeVisible();
  });

  test("the same file twice shows one preview", async ({ page }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles([
      pngFile("a.png"),
      pngFile("a.png"),
    ]);
    await expect(previews(f)).toHaveCount(1);
    await field(f, "Photos").setInputFiles(pngFile("a.png"));
    await expect(previews(f)).toHaveCount(1);
  });

  test("six files show five previews and a count message for the sixth", async ({
    page,
  }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles(
      pngFiles(["p1.png", "p2.png", "p3.png", "p4.png", "p5.png", "p6.png"]),
    );
    await expect(previews(f)).toHaveCount(5);
    await expect(
      f.getByText("Only 5 photos can be attached; p6.png was not added"),
    ).toBeVisible();
  });

  test("a text file is rejected with the type message and gets no preview", async ({
    page,
  }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles(textFile("notes.txt"));
    await expect(
      f.getByText("notes.txt is not a JPEG, PNG or WebP image"),
    ).toBeVisible();
    await expect(previews(f)).toHaveCount(0);
  });

  test("a JPEG of 10 MB plus one byte is rejected with the size message", async ({
    page,
  }) => {
    const f = await open(page);
    await field(f, "Photos").setInputFiles(jpegOfSize("big.jpg", TEN_MB + 1));
    await expect(f.getByText("big.jpg is larger than 10 MB")).toBeVisible();
    await expect(previews(f)).toHaveCount(0);
  });

  test("a hostile file name is rendered as literal text and runs nothing", async ({
    page,
  }) => {
    const hostile = "<img src=x onerror=alert(1)>.png";
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      void d.dismiss();
    });
    const f = await open(page);
    await field(f, "Photos").setInputFiles(pngFile(hostile));
    await expect(previews(f)).toHaveCount(1);
    await expect(f.getByText(hostile, { exact: true }).first()).toBeVisible();
    await expect(f.locator('img[src="x"]')).toHaveCount(0);
    await expect(f.locator("img")).toHaveCount(1);
    expect(dialogs).toEqual([]);
  });

  test("a valid submit with two photos and an estimate ends in a Simulated notice and resets the form", async ({
    page,
  }) => {
    const mutations = trackMutations(page);
    const f = await open(page);
    await expect(attachedEstimate(page)).toContainText(HEATED_RANGE);
    await fillInquiry(f);
    await field(f, "Photos").setInputFiles(
      pngFiles(["kitchen.png", "bath.png"]),
    );
    await expect(previews(f)).toHaveCount(2);
    await submitButton(f).click();

    await expectSimulatedNotice(page);
    const notice = inquiryNotice(page, NAME);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(`Estimate attached: ${HEATED_RANGE}`);
    await expect(notice).toContainText("kitchen.png");
    await expect(notice).toContainText("bath.png");

    await expect(errorSummary(page)).toHaveCount(0);
    await expect(field(f, "Name")).toHaveValue("");
    await expect(field(f, "Email")).toHaveValue("");
    await expect(field(f, "About your project")).toHaveValue("");
    await expect(previews(f)).toHaveCount(0);

    const unexpected = mutations.filter(
      (m) => !/^POST \S+\/api\/sim\/estimate$/.test(m),
    );
    expect(unexpected, "requests other than the estimate simulation").toEqual(
      [],
    );
  });

  test("photos never leave the browser: no request carries image data", async ({
    page,
  }) => {
    const bodies: string[] = [];
    page.on("request", (req) => {
      if (req.method() !== "GET" && req.method() !== "HEAD") {
        bodies.push(req.postData() ?? "");
      }
    });
    const f = await open(page);
    await fillInquiry(f);
    await field(f, "Photos").setInputFiles(pngFiles(["kitchen.png"]));
    await submitButton(f).click();
    await expect(inquiryNotice(page, NAME)).toBeVisible();
    for (const body of bodies) {
      expect(body).not.toContain("kitchen.png");
      expect(body).not.toContain("PNG");
    }
  });
});
