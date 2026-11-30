import { test, expect } from "./fixtures";
import { expectDemoBanner } from "./helpers/labels";
import { loadProfile, loadTestimonials } from "./helpers/vance-data";

test.describe("vance home", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/vance");
    await expectDemoBanner(page);
  });

  for (const name of [
    "About",
    "Career",
    "Certifications",
    "Testimonials",
    "References",
  ]) {
    test(`shows the "${name}" heading`, async ({ page }) => {
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
    });
  }

  test("shows every bio paragraph", async ({ page }) => {
    for (const para of loadProfile().bio) {
      await expect(
        page.getByRole("main").getByText(para, { exact: true }).first(),
        para.slice(0, 40),
      ).toBeVisible();
    }
  });

  test("shows every testimonial quote and author", async ({ page }) => {
    const items = loadTestimonials();
    expect(items.length).toBeGreaterThanOrEqual(3);
    for (const t of items) {
      await expect(
        page.getByText(t.quote).first(),
        `quote by ${t.author}`,
      ).toBeVisible();
      await expect(
        page.getByText(t.author).first(),
        `author ${t.author}`,
      ).toBeVisible();
    }
  });

  test("shows every career timeline entry", async ({ page }) => {
    for (const entry of loadProfile().timeline) {
      await expect(
        page.getByText(entry.title, { exact: true }).first(),
        entry.title,
      ).toBeVisible();
    }
  });

  test("shows every certification", async ({ page }) => {
    for (const cert of loadProfile().certifications) {
      await expect(
        page.getByText(cert.name, { exact: true }).first(),
        cert.name,
      ).toBeVisible();
    }
  });

  test("lists three references, each with contact details on request", async ({
    page,
  }) => {
    const refs = page.getByRole("region", { name: "References" });
    const items = refs.getByRole("listitem");
    await expect(items).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(items.nth(i)).toContainText("Contact details on request");
    }
  });

  test("the booking call to action goes to /vance/book", async ({ page }) => {
    await page
      .getByRole("main")
      .getByRole("link", { name: /book/i })
      .last()
      .click();
    await expect(page).toHaveURL(/\/vance\/book$/);
  });

  test("eagerly loads the first three project images only", async ({
    page,
  }) => {
    const images = page.locator("#work img");
    await expect(images).toHaveCount(9);
    for (let i = 0; i < 3; i++) {
      await expect(images.nth(i), `project image ${i + 1}`).toHaveAttribute(
        "loading",
        "eager",
      );
    }
    await expect(images.nth(3), "fourth project image").toHaveAttribute(
      "loading",
      "lazy",
    );
  });

  test("the hero h1 has the brand and every headline line, in uppercase display type", async ({
    page,
  }) => {
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toContainText("Teodor Vance, Builder");
    for (const line of loadProfile().hero.headline) {
      await expect(h1).toContainText(line);
    }
    await expect(h1).toHaveCSS("text-transform", "uppercase");
  });

  test("the hero shows the eyebrow and an At a glance list of three stats", async ({
    page,
  }) => {
    const { eyebrow, stats } = loadProfile().hero;
    await expect(
      page.getByRole("main").getByText(eyebrow, { exact: true }),
    ).toBeVisible();
    const list = page.getByRole("list", { name: "At a glance" });
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(items.nth(i)).toContainText(stats[i].value);
      await expect(items.nth(i)).toContainText(stats[i].label);
    }
  });

  test("the hero band is filled with the accent colour", async ({ page }) => {
    const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    // Resolve --accent to rgb, then find the first painted ancestor of the h1.
    const result = await h1.evaluate((el) => {
      const root = el.closest('[data-theme="vance"]')!;
      const probe = document.createElement("span");
      probe.style.color = getComputedStyle(root).getPropertyValue("--accent");
      root.appendChild(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      let node: Element | null = el;
      while (node) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
          return { accent, bg };
        }
        node = node.parentElement;
      }
      return { accent, bg: "none" };
    });
    expect(result.bg).toBe(result.accent);
  });

  test("the header nav links to each section and the CTA to /vance/book", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    const targets = [
      ["Work", "/vance#work", "work"],
      ["About", "/vance#about", "about"],
      ["Credentials", "/vance#credentials", "credentials"],
      ["References", "/vance#references", "references"],
    ] as const;
    for (const [name, href, id] of targets) {
      await expect(
        header.getByRole("link", { name, exact: true }),
        name,
      ).toHaveAttribute("href", href);
      await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    }
    await expect(
      header.getByRole("link", { name: "Book a consultation" }),
    ).toHaveAttribute("href", "/vance/book");
  });

  test("hazard stripes are decorative: at least one, each aria-hidden", async ({
    page,
  }) => {
    const stripes = page.locator("[data-vance-hazard]");
    expect(await stripes.count()).toBeGreaterThanOrEqual(1);
    for (const el of await stripes.all()) {
      await expect(el).toHaveAttribute("aria-hidden", "true");
    }
  });

  test("the primary hero CTA has a hard offset shadow", async ({ page }) => {
    const cta = page
      .getByRole("main")
      .getByRole("link", { name: "Book a consultation" })
      .first();
    await expect(cta).toBeVisible();
    const shadow = await cta.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).not.toBe("none");
  });

  test("hover motion is off under prefers-reduced-motion", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "mobile", "hover is desktop only");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const cta = page
      .getByRole("main")
      .getByRole("link", { name: "Book a consultation" })
      .first();
    await cta.hover();
    await expect(cta).toHaveCSS("transform", "none");
  });

  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    // Wait for hydration: Reset demo is disabled until then.
    await expect(
      page
        .getByRole("region", { name: "Demo banner" })
        .getByRole("button", { name: "Reset demo" }),
    ).toBeEnabled();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("the footer carries the fictional-content notice", async ({ page }) => {
    await expect(page.getByRole("contentinfo")).toContainText(
      "All companies, people, projects, reviews and numbers in these demos are fictional.",
    );
  });
});
