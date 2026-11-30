import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { PAGES } from "./helpers/sites";

test.describe("mobile layout", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile project only");
  });

  for (const route of PAGES) {
    test(`${route.path} has no horizontal overflow and a visible banner`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expectDemoBanner(page);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    });
  }

  test("vance booking slot buttons are at least 44px tall", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
    await page.goto("/vance/book");
    const slots = page
      .getByRole("region", { name: "Book a consultation" })
      .getByRole("button", { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), .* at / });
    await expect(slots.first()).toBeVisible();
    const n = await slots.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const box = await slots.nth(i).boundingBox();
      expect(box, `slot ${i} box`).not.toBeNull();
      expect(box!.height, `slot ${i} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("vance header nav links are inside the viewport and at least 44px tall", async ({
    page,
  }) => {
    await page.goto("/vance");
    const viewport = page.viewportSize()!;
    const header = page.getByRole("banner");
    for (const name of ["Work", "About", "Credentials", "References"]) {
      const link = header.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      const box = await link.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
      expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("vance hero headline fits the viewport without horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/vance");
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const box = await h1.boundingBox();
    expect(box, "h1 box").not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
  });

  test("halvorsen header links are inside the viewport and at least 44px tall", async ({
    page,
  }) => {
    await page.goto("/halvorsen");
    const viewport = page.viewportSize()!;
    expect(viewport.width).toBeLessThanOrEqual(412);
    const header = page.getByRole("banner");
    for (const name of ["Projects", "Subcontractors", "RFP"]) {
      const link = header.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      const box = await link.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
      expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("halvorsen Scroll cue is inside the viewport and at least 44px tall", async ({
    page,
  }) => {
    await page.goto("/halvorsen");
    const viewport = page.viewportSize()!;
    const cue = page.locator('a[href="#numbers"]');
    await expect(cue).toBeVisible();
    const box = await cue.boundingBox();
    expect(box, "cue box").not.toBeNull();
    expect(box!.x, "cue left").toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, "cue right").toBeLessThanOrEqual(
      viewport.width,
    );
    expect(box!.y + box!.height, "cue bottom").toBeLessThanOrEqual(
      viewport.height,
    );
    expect(box!.height, "cue height").toBeGreaterThanOrEqual(44);
  });

  test("halvorsen hero headline fits the viewport without horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/halvorsen");
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const box = await h1.boundingBox();
    expect(box, "h1 box").not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
  });

  test("vance filter controls fit inside the viewport width", async ({
    page,
  }) => {
    await page.goto("/vance");
    const viewport = page.viewportSize()!;
    for (const name of ["Category", "Year"]) {
      const select = page.getByLabel(name, { exact: true });
      await expect(select).toBeVisible();
      const box = await select.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
    }
  });

  test("halvorsen filter controls fit inside the viewport width", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    const viewport = page.viewportSize()!;
    for (const name of ["Sector", "Borough", "Year", "Value band"]) {
      const select = page.getByLabel(name, { exact: true });
      await expect(select).toBeVisible();
      const box = await select.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
      expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("halvorsen project map is at least 240px tall and inside the viewport width", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    const map = page.getByRole("region", { name: "Project map" });
    await expect(map).toBeVisible();
    const box = await map.boundingBox();
    expect(box, "map box").not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(240);
    expect(box!.x + box!.width).toBeLessThanOrEqual(
      page.viewportSize()!.width + 1,
    );
  });

  test("halvorsen map sits visually above the project list", async ({
    page,
  }) => {
    await page.goto("/halvorsen/projects");
    const map = page.getByRole("region", { name: "Project map" });
    const firstCard = page.locator("[data-card-id]").first();
    await expect(map).toBeVisible();
    await expect(firstCard).toBeVisible();
    const mapBox = await map.boundingBox();
    const cardBox = await firstCard.boundingBox();
    expect(mapBox, "map box").not.toBeNull();
    expect(cardBox, "card box").not.toBeNull();
    expect(mapBox!.y).toBeLessThan(cardBox!.y);
  });

  for (const [path, formName] of [
    ["/halvorsen/rfp", "Request for proposal"],
    ["/halvorsen/subcontractors", "Subcontractor registration"],
  ] as const) {
    test(`${path} form controls are at least 44px tall`, async ({ page }) => {
      await page.goto(path);
      const f = page.getByRole("form", { name: formName });
      await expect(f).toBeVisible();
      const controls = f.locator(
        'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea, button[type="submit"]',
      );
      const n = await controls.count();
      expect(n).toBeGreaterThan(5);
      for (let i = 0; i < n; i++) {
        const box = await controls.nth(i).boundingBox();
        expect(box, `control ${i} box`).not.toBeNull();
        expect(box!.height, `control ${i} height`).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test("marrow header links are inside the viewport and at least 44px tall at 412px", async ({
    page,
  }) => {
    await page.goto("/marrow");
    const viewport = page.viewportSize()!;
    expect(viewport.width).toBeLessThanOrEqual(412);
    const bar = page.getByRole("banner");
    for (const name of [
      "Before & after",
      "Gallery",
      "Estimate",
      "Book a consultation",
    ]) {
      const link = bar.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      const box = await link.boundingBox();
      expect(box, `${name} box`).not.toBeNull();
      expect(box!.x, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
      expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("marrow hero: the headline panel stacks under the photo and fits the width", async ({
    page,
  }) => {
    await page.goto("/marrow");
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const panel = h1.locator(
      "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' bg-accent ')][1]",
    );
    const panelBox = await panel.boundingBox();
    const mediaBox = await page.locator("[data-hero-media]").boundingBox();
    expect(panelBox, "panel box").not.toBeNull();
    expect(mediaBox, "media box").not.toBeNull();
    const vw = page.viewportSize()!.width;
    expect(panelBox!.x, "panel left").toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width, "panel right").toBeLessThanOrEqual(
      vw,
    );
    expect(panelBox!.width, "panel is full width").toBeGreaterThanOrEqual(
      vw - 2,
    );
    // Stacked: the panel starts in the lower part of the photo and ends below it.
    expect(panelBox!.y, "panel top").toBeGreaterThan(
      mediaBox!.y + mediaBox!.height * 0.5,
    );
    expect(panelBox!.y + panelBox!.height, "panel bottom").toBeGreaterThan(
      mediaBox!.y + mediaBox!.height,
    );
    const hbox = await h1.boundingBox();
    expect(hbox!.x + hbox!.width, "h1 right").toBeLessThanOrEqual(vw);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
  });

  test("marrow gallery thumbnails are at least 44px tall and the lightbox image fits the viewport", async ({
    page,
  }) => {
    await page.goto("/marrow");
    await expect(
      page.getByRole("region", { name: "Demo banner" }).getByRole("button", {
        name: "Reset demo",
      }),
    ).toBeEnabled();
    const viewport = page.viewportSize()!;
    const panel = page.getByRole("tabpanel");
    const thumbs = panel.getByRole("button");
    await expect(thumbs.first()).toBeVisible();
    const n = await thumbs.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const box = await thumbs.nth(i).boundingBox();
      expect(box, `thumbnail ${i} box`).not.toBeNull();
      expect(box!.height, `thumbnail ${i} height`).toBeGreaterThanOrEqual(44);
      expect(box!.width, `thumbnail ${i} width`).toBeGreaterThanOrEqual(44);
    }
    await thumbs.first().click();
    const dialog = page.getByRole("dialog", { name: "Photo viewer" });
    await expect(dialog).toBeVisible();
    const img = dialog.getByRole("img");
    await expect(img).toBeVisible();
    const ibox = await img.boundingBox();
    expect(ibox, "lightbox image box").not.toBeNull();
    expect(ibox!.x, "image left").toBeGreaterThanOrEqual(0);
    expect(ibox!.x + ibox!.width, "image right").toBeLessThanOrEqual(
      viewport.width,
    );
    expect(ibox!.y, "image top").toBeGreaterThanOrEqual(0);
    expect(ibox!.y + ibox!.height, "image bottom").toBeLessThanOrEqual(
      viewport.height,
    );
    for (const name of ["Previous photo", "Next photo", "Close"]) {
      const b = await dialog.getByRole("button", { name }).boundingBox();
      expect(b, `${name} box`).not.toBeNull();
      expect(b!.height, `${name} height`).toBeGreaterThanOrEqual(44);
      expect(b!.x + b!.width, `${name} right`).toBeLessThanOrEqual(
        viewport.width,
      );
    }
  });

  test("marrow estimator controls are at least 44px tall and fit the viewport", async ({
    page,
  }) => {
    await page.goto("/marrow/estimate");
    const viewport = page.viewportSize()!;
    const region = page.getByRole("region", {
      name: "Renovation cost estimator",
    });
    await expect(region).toBeVisible();
    const controls = region.locator(
      'select, input[type="text"], input:not([type]), input[inputmode], input[type="radio"], input[type="checkbox"], button',
    );
    await expect(controls.first()).toBeVisible();
    const n = await controls.count();
    expect(n).toBeGreaterThan(5);
    for (let i = 0; i < n; i++) {
      const c = controls.nth(i);
      // Native radios and checkboxes are covered by their labels; measure the label hit area then.
      const target =
        (await c.getAttribute("type")) === "radio" ||
        (await c.getAttribute("type")) === "checkbox"
          ? c.locator("xpath=ancestor::label[1]")
          : c;
      if ((await target.count()) === 0) continue;
      const box = await target.boundingBox();
      if (!box) continue;
      expect(box.height, `control ${i} height`).toBeGreaterThanOrEqual(44);
      expect(box.x, `control ${i} left`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `control ${i} right`).toBeLessThanOrEqual(
        viewport.width,
      );
    }
  });

  test("marrow consult form controls and booking slots are at least 44px tall", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T12:00:00Z"));
    await page.goto("/marrow/consult");
    const f = page.getByRole("form", { name: "Consultation inquiry" });
    await expect(f).toBeVisible();
    const controls = f.locator(
      'input:not([type="checkbox"]):not([type="radio"]), select, textarea, button[type="submit"]',
    );
    const n = await controls.count();
    expect(n).toBeGreaterThan(4);
    for (let i = 0; i < n; i++) {
      const box = await controls.nth(i).boundingBox();
      expect(box, `control ${i} box`).not.toBeNull();
      expect(box!.height, `control ${i} height`).toBeGreaterThanOrEqual(44);
    }
    const slots = page
      .getByRole("region", { name: "Book a consultation", exact: true })
      .getByRole("button", { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), .* at / });
    await expect(slots.first()).toBeVisible();
    const m = await slots.count();
    for (let i = 0; i < m; i++) {
      const box = await slots.nth(i).boundingBox();
      expect(box!.height, `slot ${i} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test("showcase cards stack in one column", async ({ page }) => {
    await page.goto("/");
    const cards = page
      .getByRole("list", { name: "Demo sites" })
      .getByRole("article");
    await expect(cards).toHaveCount(5);
    const boxes = [];
    for (let i = 0; i < 5; i++) {
      const box = await cards.nth(i).boundingBox();
      expect(box, `card ${i} box`).not.toBeNull();
      boxes.push(box!);
    }
    for (let i = 1; i < boxes.length; i++) {
      expect(
        Math.abs(boxes[i].x - boxes[0].x),
        `card ${i} x`,
      ).toBeLessThanOrEqual(1);
      expect(boxes[i].y, `card ${i} below previous`).toBeGreaterThanOrEqual(
        boxes[i - 1].y + boxes[i - 1].height - 1,
      );
    }
  });
});
