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
  await expect(page.locator("body")).not.toBeEmpty();

  await page.goto(`${ORIGIN}/arch/`, { waitUntil: "networkidle" });
  await expect(page.locator("body")).not.toBeEmpty();
  const hasGraph = await page.evaluate(() => {
    return Boolean(document.querySelector("canvas, svg"));
  });
  expect(hasGraph).toBe(true);
  expect(errors).toEqual([]);
});

test("404 short-link /rgba redirects to /moonrgba", async ({ page }) => {
  await mountDist(page);
  await page.goto(`${ORIGIN}/rgba`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  expect(page.url()).toContain("/moonrgba");
});
