import { expect, test } from "@playwright/test";
import { trackPageErrors } from "./helpers";

test.describe("public home page", () => {
  test("renders the header, hero and sections without errors", async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto("/");

    await expect(page).toHaveTitle(/GameSpot/i);
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/YOUR GAME/i);
    await expect(page.getByText("One Turf. Every Match. Endless Fun.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "How GameSpot Works" })).toBeVisible();
    for (const step of ["Discover Pitch", "Pick Your Slot", "Secure Booking", "Turn Up & Play"]) {
      await expect(page.getByRole("heading", { name: step })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("signed-out visitors see Get Started and Login", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/sign-up");
    await expect(page.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/sign-in");
  });

  test("'Book a Turf' sends a signed-out visitor to sign-in", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Book a Turf/i }).click();
    await expect(page).toHaveURL(/sign-in/);
  });

  test("nav links point to their page sections", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    for (const [name, href] of [
      ["Home", "/#home"],
      ["Images", "/#images"],
      ["Review", "/#reviews"],
      ["Contact", "/#contact"],
    ]) {
      await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  test("featured images gallery renders with cards and images", async ({ page }) => {
    await page.goto("/");
    const gallery = page.locator(".featured-section");
    await gallery.scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "Featured Images" })).toBeVisible();

    const cards = gallery.locator(".venue-card");
    await expect(cards).toHaveCount(3);
    await expect(cards.first().locator("img")).toBeVisible();

    // The first card uses the local hero image, so it must actually load
    // (external images may be blocked in CI, so only this one is asserted).
    const localImg = gallery.locator('img[src="/hero-turf.jpg"]');
    await expect(localImg).toBeVisible();
    await expect
      .poll(async () => localImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  });

  test("has no horizontal scrolling at this screen size", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("contact page", () => {
  test("renders with header, contact content and footer", async ({ page }) => {
    await page.goto("/contact");
    await expect(page).toHaveTitle(/Contact Us/i);
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contact Us" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reach Us" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Good To Know" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("login / sign-up links are present on the contact page", async ({ page }) => {
    await page.goto("/contact");
    // Header auth links (always shown for signed-out visitors)
    await expect(page.getByRole("link", { name: "Login", exact: true })).toHaveAttribute("href", "/sign-in");
    await expect(page.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/sign-up");
    // In-page CTA
    await expect(page.getByRole("link", { name: /Login to Book/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Login to Book/i })).toHaveAttribute("href", /sign-in/);
    await expect(page.getByRole("link", { name: /Create an account/i })).toHaveAttribute("href", "/sign-up");
  });

  test("the Help & FAQs link points to /faq", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("link", { name: /Help & FAQs/i })).toHaveAttribute("href", "/faq");
  });
});

test.describe("auth entry points", () => {
  test("home header shows Login and Get Started for signed-out visitors", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Login", exact: true })).toHaveAttribute("href", "/sign-in");
    await expect(page.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/sign-up");
  });

  test("sign-in and sign-up routes load", async ({ page }) => {
    expect((await page.goto("/sign-in"))?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/sign-in/);
    expect((await page.goto("/sign-up"))?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/sign-up/);
  });
});

test.describe("design polish layer", () => {
  test("header is sticky and stays visible after scrolling", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("header.home-header")).toHaveCSS("position", "sticky");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator("header.home-header")).toBeInViewport();
  });

  test("step cards are rounded and lift on hover", async ({ page }) => {
    await page.goto("/");
    const card = page.locator(".step-card").first();
    await card.scrollIntoViewIfNeeded();
    // Rounded (polish layer), without pinning the exact pixel value
    const radius = await card.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBeGreaterThanOrEqual(12);
    await card.hover();
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).transform))
      .not.toBe("none");
  });

  test("keyboard focus shows a visible outline", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard focus is a desktop concern");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el ? getComputedStyle(el).outlineStyle : "none";
    });
    expect(outline).not.toBe("none");
  });

  test("respects reduced-motion preference", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  });

  test("hero accent word uses a gradient text fill", async ({ page }) => {
    await page.goto("/");
    const fill = await page
      .locator(".home-hero__title span")
      .first()
      .evaluate((el) => getComputedStyle(el).webkitTextFillColor || getComputedStyle(el).getPropertyValue("-webkit-text-fill-color"));
    // Transparent fill means the gradient shows through
    expect(fill).toMatch(/rgba?\(0, 0, 0, 0\)|transparent/);
  });

  test("section tag renders as a rounded pill", async ({ page }) => {
    await page.goto("/");
    const tag = page.locator(".public-section__tag").first();
    await tag.scrollIntoViewIfNeeded();
    const radius = await tag.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBeGreaterThanOrEqual(12);
  });
});
