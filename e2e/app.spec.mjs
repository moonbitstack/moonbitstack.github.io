import { test, expect } from "@playwright/test";
import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve, extname, sep } from "node:path";

const distDir = resolve(import.meta.dirname, "..", "dist");
const ORIGIN = "http://moonstack.local";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ico": "image/x-icon",
};

function resolveDistFile(pathname) {
  let clean = decodeURIComponent(pathname.split("?")[0]);
  if (clean.endsWith("/")) clean += "index.html";
  let candidate = resolve(distDir, "." + clean);
  if (!candidate.startsWith(distDir + sep) && candidate !== distDir) return null;
  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    candidate = resolve(candidate, "index.html");
  }
  if (!existsSync(candidate) || !statSync(candidate).isFile()) {
    const htmlFallback = resolve(distDir, "." + clean + ".html");
    if (htmlFallback.startsWith(distDir + sep) && existsSync(htmlFallback)) {
      return htmlFallback;
    }
    return null;
  }
  return candidate;
}

async function mountDist(page) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    const file = resolveDistFile(url.pathname);
    if (!file) {
      const notFound = resolve(distDir, "404.html");
      if (existsSync(notFound)) {
        await route.fulfill({
          status: 404,
          contentType: "text/html; charset=utf-8",
          body: readFileSync(notFound),
        });
      } else {
        await route.fulfill({ status: 404, body: "Not found" });
      }
      return;
    }
    const ext = extname(file).toLowerCase();
    await route.fulfill({
      status: 200,
      contentType: MIME[ext] || "application/octet-stream",
      body: readFileSync(file),
    });
  });
}

test("home renders cleanly with zero console errors and zero 390px overflow", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await mountDist(page);
  await page.goto(`${ORIGIN}/`, { waitUntil: "networkidle" });
  await expect(page.locator("body")).not.toBeEmpty();
  const title = await page.title();
  expect(title.length).toBeGreaterThan(0);

  // Narrow mobile viewport: zero horizontal scroll.
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test("#full view persists and /arch renders interactive graph", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await mountDist(page);
  await page.goto(`${ORIGIN}/#full`, { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("data-full", "");
  await page.locator(".rail a[href='#data']").click();
  await expect(page.locator("html")).toHaveAttribute("data-full", "");

  await page.goto(`${ORIGIN}/arch/?module=moonapi`, { waitUntil: "networkidle" });
  await expect(page.locator("body")).not.toBeEmpty();
  await expect(page.locator("html")).toHaveAttribute("data-full", "");
  await expect(page.locator(".arch-detail h3")).toContainText("moonapi");
  await expectPainted(page.locator(".arch-canvas"));
  await page.locator(".arch-chip").first().click();
  await expect(page.locator(".arch-detail h3")).not.toContainText("moonapi");
  await page.locator("[data-arch-reset]").click();
  await expect(page.locator(".arch-hint")).toBeVisible();
  await page.locator('[data-layer="L6"]').click();
  await page.locator('[data-jump="moonapi"]').click();
  await expect(page).toHaveURL(/module=moonapi/);
  await page.locator('[data-zoom="1.4"]').click();
  await expectPainted(page.locator(".arch-canvas"));
  expect(errors).toEqual([]);
});

test("404 short-link /rgba redirects to /moonrgba", async ({ page }) => {
  await mountDist(page);
  await page.goto(`${ORIGIN}/rgba`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  expect(page.url()).toContain("/moonrgba");
});

async function expectPainted(canvas) {
  // A canvas may be mounted and still paint black if the colour tokens don't resolve.
  await expect
    .poll(() =>
      canvas.evaluate((el) => {
        const pixels = el.getContext("2d").getImageData(0, 0, el.width, el.height);
        return new Set(new Uint32Array(pixels.data.buffer)).size;
      }),
    )
    .toBeGreaterThan(20);
}

for (const skin of ["yggdrasil", "gallery", "vinyl"]) {
  test(skin + " supports touch-sized screens, both palettes and layer filtering", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await mountDist(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    await page.goto(ORIGIN + "/?skin=" + skin, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
    await expectPainted(page.locator(".print"));
    await page.locator(".mode").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator(".lang-btn").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh");
    await expectPainted(page.locator(".print"));
    await page.locator('[data-band="0"]').click();
    await expect(page.locator(".found")).toBeVisible();
    if (skin === "vinyl") {
      await expect(page.locator(".found .record").first()).toBeVisible();
      await page.locator(".views button").last().click();
    }
    const layers = await page.locator(".found .dep").allTextContents();
    expect(layers.length).toBeGreaterThan(0);
    expect(layers.every((layer) => /L[678]/.test(layer))).toBe(true);
    await page.locator(".found button").click();
    await page.locator(".search input").fill("骨骼动画");
    await expect(page.locator(".found .item h3").first()).toContainText("moonskel");
    await page.locator(".views button").last().click();
    await expect(page.locator(".body")).toHaveAttribute("data-layout", "list");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("skin switcher button is hidden while URL ?skin=vinyl keeps module linked to its graph", async ({ page }) => {
  await mountDist(page);
  await page.goto(ORIGIN + "/?skin=yggdrasil", { waitUntil: "networkidle" });
  await expect(page.locator(".exhibit, [data-skin-btn]")).toHaveCount(0);
  await page.goto(ORIGIN + "/?skin=vinyl", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("data-skin", "vinyl");
  await page.locator(".connections").press("ArrowRight");
  const selected = await page.locator(".pin strong").innerText();
  await page.locator(".pin a").click();
  await expect(page.locator(".arch-detail h3")).toContainText(selected);
  await expect(page.locator("html")).toHaveAttribute("data-skin", "vinyl");
});

test("unlisted /dev renders all 12 groups with noindex, device presets, and zero overflow", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mountDist(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(ORIGIN + "/dev/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.locator(".dev-group")).toHaveCount(12);
  await page.locator('[data-vp-btn="412x915"]').click();
  await expect(page.locator("#dev-vp-badge")).toContainText("412×915");
  await page.locator("#dev-rotate").click();
  await expect(page.locator("#dev-vp-badge")).toContainText("915×412");
  await page.locator('[data-cols-btn="3"]').click();
  await expect(page.locator(".dev-shell")).toHaveAttribute("data-cols", "3");
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test("loads with system brightness and English, then toggles directly", async ({ browser }) => {
  const page = await browser.newPage({ locale: "zh-CN", colorScheme: "dark" });
  await mountDist(page);
  await page.goto(ORIGIN + "/", { waitUntil: "networkidle" });
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.locator(".mode").click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".popover,select")).toHaveCount(0);
  await page.locator(".lang-btn").click();
  await expect(html).toHaveAttribute("lang", "zh");
  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveAttribute("lang", "zh");
  await page.locator(".lang-btn").click();
  await expect(html).toHaveAttribute("lang", "en");
  await page.close();
});

test("logo draw is independent of the skin, stable in the tab and switches at 5%", async ({ page }) => {
  await mountDist(page);
  await page.addInitScript(() => {
    const m = location.search.match(/roll=([.0-9]+)/);
    if (m) {
      sessionStorage.removeItem("ms:logo");
      const random = Math.random;
      Math.random = () => {
        Math.random = random;
        return Number(m[1]);
      };
    }
  });
  await page.goto(ORIGIN + "/?skin=vinyl&roll=0.0499");
  await expect(page.locator(".brand .rabbit")).toBeVisible();
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /moonkits.svg/);
  await page.goto(ORIGIN + "/?skin=gallery");
  await expect(page.locator(".brand .rabbit")).toBeVisible();
  await page.goto(ORIGIN + "/?skin=yggdrasil&roll=0.05");
  await expect(page.locator(".brand svg")).toBeVisible();
  await expect(page.locator(".brand .rabbit")).toBeHidden();
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /crescent.svg/);
});

test("each vinyl drawer slides independently, with searchable records and liner notes", async ({ page }) => {
  await mountDist(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/?skin=vinyl#modules", { waitUntil: "networkidle" });
  const drawers = page.locator(".strata .crate");
  const names = await drawers.locator(".record").evaluateAll((buttons) => buttons.map((b) => b.ariaLabel));
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBeGreaterThanOrEqual(152);
  await expect(drawers).toHaveCount(12);
  const sleeveLogo = page.locator(".pressing .sleeve-art img").first();
  await expect(sleeveLogo).toHaveAttribute("src", /^https:\/\/moonbitstack\.github\.io\//);
  const row = page.locator("#web .records");
  const other = page.locator("#net .records");
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.43, box.y + box.height / 2, { steps: 14 });
  await page.mouse.up();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  expect(await other.evaluate((el) => el.scrollLeft)).toBe(0);
  await expect(page.locator(".liner")).toHaveCount(0);
  const grip = await page.locator("#web .grip").boundingBox();
  await page.mouse.move(grip.x + 12, grip.y + 9);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width, grip.y + 9, { steps: 16 });
  await page.mouse.up();
  await expect(page.locator("#web .turns button").last()).toBeDisabled();
  await page.locator("#web .turns button").first().click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(0);
  await page.locator('#web [aria-label="mooncat"]').click();
  const liner = page.locator(".liner");
  await expect(liner.locator("h3")).toContainText("mooncat");
  await page.keyboard.press("ArrowRight");
  await expect(liner.locator("h3")).toContainText("moonapi");
  await expect(liner.locator(".dep")).toHaveAttribute("href", "/arch/?module=moonapi");
  await page.keyboard.press("Escape");
  await expect(liner).toHaveCount(0);
  await expect(page.locator('#web [aria-label="moonapi"]')).toBeFocused();
  await page.locator(".search input").fill("moon");
  await page.locator(".search input").fill("骨骼动画");
  await expect(page.locator(".found .crate")).toHaveCount(1);
  await expect(page.locator(".found .record").first()).toHaveAttribute("aria-label", "moonskel");
  await page.locator(".search input").fill("mooncat");
  await expect(page.locator(".found .record").first()).toHaveAttribute("aria-label", "mooncat");
  expect(errors).toEqual([]);
});

test("flipping to the last record keeps the drawer aligned after hover and search", async ({ page }) => {
  await mountDist(page);
  await page.goto(ORIGIN + "/?skin=vinyl#modules", { waitUntil: "networkidle" });
  const row = page.locator("#web .records");
  const last = row.locator(".record").last();
  const limit = () => row.evaluate((el) => el.scrollWidth - el.clientWidth);
  const initial = await limit();
  await row.locator(".record").first().click();
  await page.locator(".liner").evaluate((el) => {
    const next = el.querySelector(".turns button:last-child");
    const count = document.querySelectorAll("#web .record").length;
    for (let i = 1; i < count; i++) next.click();
  });
  await page.keyboard.press("Escape");
  await expect(last).toBeFocused();
  await last.hover();
  await last.evaluate(async (el) => {
    await Promise.allSettled(el.getAnimations({ subtree: true }).map((animation) => animation.finished));
  });
  expect(await limit()).toBe(initial);
  await page.locator(".search input").fill("mooncat");
  await page.locator(".search input").clear();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(initial);
});

test("a sideways swipe on the open jacket turns one record", async ({ page }) => {
  await mountDist(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ORIGIN + "/?skin=vinyl#modules", { waitUntil: "networkidle" });
  await page.locator("#web .record").first().click();
  const jacket = page.locator(".liner .pressing");
  await jacket.dispatchEvent("touchstart", { touches: [{ identifier: 0, clientX: 260, clientY: 210 }] });
  await jacket.dispatchEvent("touchend", { changedTouches: [{ identifier: 0, clientX: 80, clientY: 219 }] });
  await expect(page.locator(".liner .album-name")).toHaveText("mooncat");
  await jacket.dispatchEvent("touchstart", { touches: [{ identifier: 0, clientX: 180, clientY: 280 }] });
  await jacket.dispatchEvent("touchend", { changedTouches: [{ identifier: 0, clientX: 220, clientY: 130 }] });
  await expect(page.locator(".liner h3")).toContainText("mooncat");
});
