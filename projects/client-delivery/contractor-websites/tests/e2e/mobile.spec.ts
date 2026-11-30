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
