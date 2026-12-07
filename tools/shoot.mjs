#!/usr/bin/env node
/**
 * Capture every prototype screen at 360 and 1280, in Arabic and French.
 *
 *   node tools/shoot.mjs              # everything
 *   node tools/shoot.mjs home sms     # selected screens
 *
 * Playwright is not a project dependency. By default this looks for it in a
 * sibling ../.tooling install; override with PLAYWRIGHT_PATH.
 *
 * Output: screens/<width>/<lang>/<screen>.png + screens/report.json
 * The floating presenter pill is hidden in captures.
 */
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";

const require = createRequire(import.meta.url);
const PROJECT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = pathToFileURL(path.join(PROJECT, "index.html")).href;
const PLAYWRIGHT_PATH =
  process.env.PLAYWRIGHT_PATH || path.join(PROJECT, "..", ".tooling", "node_modules", "playwright");
const { chromium } = require(PLAYWRIGHT_PATH);

/* Long screens use a taller viewport instead of a full-page stitch, so the
   sticky header and fixed tab bar stay where the browser draws them. */
const WIDTHS = [
  { width: 360, height: 800 },
  { width: 1280, height: 900 },
];
const LANGS = ["ar", "fr"];

const COPY = {
  ar: { name: "أمينة بوزيد", note: "أحتاج مساعدة في ملء الاستمارة" },
  fr: { name: "Amina Bouzid", note: "J'ai besoin d'aide pour remplir le formulaire" },
};

const SCREENS = [
  { name: "home", hash: "/home" },
  { name: "channels-drawer", hash: "/home", after: "channels" },
  { name: "booking-1-branch", hash: "/book/branch" },
  { name: "booking-2-service", hash: "/book/service", draft: { branchId: "b1" } },
  { name: "booking-3-time", hash: "/book/time", draft: { branchId: "b1", serviceId: "cash" }, heights: { 360: 1150 } },
  {
    name: "booking-4-details",
    hash: "/book/details",
    draft: { branchId: "b1", serviceId: "cash", withSlot: true, withContact: true },
    heights: { 360: 1100 },
  },
  {
    name: "booking-5-confirmation",
    hash: "/book/confirm",
    draft: { branchId: "b1", serviceId: "cash", withSlot: true, withContact: true },
    heights: { 360: 1350 },
  },
  { name: "appointments", hash: "/appointments", heights: { 360: 1050 } },
  { name: "appointments-cancel", hash: "/appointments", after: "cancel" },
  { name: "appointments-reschedule", hash: "/appointments", after: "reschedule", heights: { 360: 900 } },
  { name: "appointment-detail", hash: "/appointments/a1", heights: { 360: 1250 } },
  { name: "arrival", hash: "/arrival/a1", heights: { 360: 1200 }, after: "arrival" },
  { name: "branches", hash: "/branches", heights: { 360: 1500 } },
  { name: "help", hash: "/help", heights: { 360: 1300, 1280: 1200 } },
  { name: "simple-home", hash: "/simple" },
  { name: "simple-1-service", hash: "/simple/service", simple: true },
  { name: "simple-2-branch", hash: "/simple/branch", simple: true, draft: { serviceId: "cash" } },
  { name: "simple-3-time", hash: "/simple/time", simple: true, draft: { serviceId: "cash", branchId: "b1" } },
  {
    name: "simple-4-person",
    hash: "/simple/person",
    simple: true,
    draft: { serviceId: "cash", branchId: "b1", withSlot: true, withContact: true },
  },
  {
    name: "simple-5-done",
    hash: "/simple/person",
    simple: true,
    draft: { serviceId: "cash", branchId: "b1", withSlot: true, withContact: true },
    heights: { 360: 1100 },
    after: "simple-done",
  },
  { name: "ivr", hash: "/ivr", after: "ivr" },
  { name: "sms", hash: "/sms", after: "sms" },
  { name: "kiosk", hash: "/kiosk", after: "kiosk" },
  { name: "admin-overview", hash: "/admin", heights: { 360: 2100, 1280: 1500 } },
  { name: "admin-schedule", hash: "/admin", heights: { 360: 2300, 1280: 1500 }, after: "admin-1" },
  { name: "admin-settings", hash: "/admin", heights: { 360: 1600, 1280: 1000 }, after: "admin-2" },
];

const only = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
const selected = only.length ? SCREENS.filter((s) => only.includes(s.name)) : SCREENS;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function seed(page, screen, lang) {
  const copy = COPY[lang];
  await page.evaluate(
    ({ draft, simple, copy }) => {
      if (simple) Mawid.shell.applySimple(true);
      if (!draft || !Object.keys(draft).length) return;
      const payload = {};
      if (draft.branchId) payload.branchId = draft.branchId;
      if (draft.serviceId) payload.serviceId = draft.serviceId;
      if (draft.withSlot) {
        const earliest = Mawid.scheduling.earliest({
          branchId: draft.branchId || "b1",
          serviceId: draft.serviceId || "cash",
        });
        if (earliest) {
          payload.date = earliest.iso;
          payload.time = earliest.time;
        }
      }
      if (draft.withContact) {
        payload.name = copy.name;
        payload.phone = "0551247890";
        payload.forSelf = true;
        payload.note = copy.note;
      }
      Mawid.store.setDraft(payload);
    },
    { draft: screen.draft || {}, simple: !!screen.simple, copy }
  );
}

async function runAfter(page, action, lang) {
  if (!action) return;
  if (action === "channels") {
    await page.locator(".home-row").first().click();
    await sleep(600);
    return;
  }
  if (action === "cancel") {
    await page.getByRole("button", { name: /إلغاء الموعد|Annuler/ }).first().click();
    await sleep(500);
    return;
  }
  if (action === "reschedule") {
    await page.getByRole("button", { name: /تغيير الموعد|Modifier/ }).first().click();
    await sleep(600);
    return;
  }
  if (action === "arrival") {
    const button = page.locator(".arrv-checkin button, .arrv-checkin .btn").first();
    if (await button.count()) {
      await button.click().catch(() => {});
      await sleep(900);
    }
    return;
  }
  if (action.startsWith("admin-")) {
    const index = Number(action.split("-")[1]);
    const tab = page.locator(".adm-tab").nth(index);
    if (await tab.count()) {
      await tab.click().catch(() => {});
      await sleep(500);
    }
    return;
  }
  if (action === "ivr") {
    const keys = [lang === "fr" ? "2" : "1", "1", "1", "1", "1"];
    for (const key of keys) {
      await page.keyboard.press(key);
      await sleep(450);
    }
    await sleep(500);
    return;
  }
  if (action === "sms") {
    const input = page.locator("#main input").first();
    await input.fill("RDV RETRAIT");
    await input.press("Enter");
    await sleep(1300);
    await input.fill("OUI");
    await input.press("Enter");
    await sleep(1500);
    return;
  }
  if (action === "kiosk") {
    await page.locator(".kiosk-start").click();
    await sleep(300);
    await page.locator("#main button").nth(3).click();
    await sleep(300);
    await page.locator("#main button").nth(2).click();
    await sleep(1500);
    return;
  }
  if (action === "simple-done") {
    await page.locator("#simple-name").fill(COPY[lang].name);
    await page.locator("#simple-phone").fill("0551247890");
    await page.locator(".simple-form button[type=submit]").click();
    await sleep(900);
  }
}

async function capture(browser, screen, lang, viewport) {
  const height = (screen.heights && screen.heights[viewport.width]) || viewport.height;
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: height },
    colorScheme: "light",
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  await context.addInitScript(
    ({ lang }) => {
      try {
        localStorage.setItem("mawid.lang", lang);
        localStorage.removeItem("mawid.state.v1");
      } catch (error) {
        /* file:// storage may be unavailable */
      }
    },
    { lang }
  );

  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push("PAGEERROR " + error.message));

  await page.goto(BASE + "#/home", { waitUntil: "load" });
  await page.waitForFunction(() => window.Mawid && window.Mawid.views, null, { timeout: 15000 });
  await page.evaluate((lang) => {
    if (Mawid.i18n.lang !== lang) Mawid.i18n.setLang(lang);
  }, lang);

  await seed(page, screen, lang);
  await page.evaluate((hash) => {
    location.hash = hash;
  }, screen.hash);
  await sleep(600);
  await runAfter(page, screen.after, lang);

  /* The presenter pill is chrome, not part of the screen. */
  await page.evaluate(() => {
    const bar = document.getElementById("demo-bar");
    if (bar) bar.style.display = "none";
  });
  await sleep(250);

  const metrics = await page.evaluate(() => {
    const text = document.body.innerText || "";
    const raw = text.match(
      /\b(?:home|booking|appointments|branches|help|simple|channels|ivr|sms|kiosk|admin|common|nav|slot|holiday|documents|schedule|data|demo|a11y)\.[a-zA-Z.]{2,}/g
    );
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      rawKeys: raw ? Array.from(new Set(raw)).slice(0, 12) : [],
      dir: document.documentElement.dir,
      hasQr: !!document.querySelector(".qr-frame svg, .arrv-ticket svg"),
    };
  });

  const folder = path.join(PROJECT, "screens", String(viewport.width), lang);
  await fs.mkdir(folder, { recursive: true });
  const file = path.join(folder, screen.name + ".png");
  await page.screenshot({ path: file });
  await context.close();

  return {
    screen: screen.name,
    lang,
    width: viewport.width,
    file: path.relative(PROJECT, file),
    errors,
    ...metrics,
  };
}

async function main() {
  const browser = await chromium.launch();
  const report = [];
  for (const viewport of WIDTHS) {
    for (const lang of LANGS) {
      for (const screen of selected) {
        try {
          const result = await capture(browser, screen, lang, viewport);
          report.push(result);
          const flags = [
            result.errors.length ? `errors:${result.errors.length}` : "",
            result.overflow > 0 ? `overflow:${result.overflow}` : "",
            result.rawKeys.length ? `keys:${result.rawKeys.join(",")}` : "",
          ]
            .filter(Boolean)
            .join(" ");
          console.log(`${result.lang}/${result.width} ${result.screen} ${flags || "ok"}`);
        } catch (error) {
          report.push({
            screen: screen.name,
            lang,
            width: viewport.width,
            error: String(error && error.message ? error.message : error),
          });
          console.log(`${lang}/${viewport.width} ${screen.name} FAILED ${error.message}`);
        }
      }
    }
  }
  await browser.close();
  await fs.writeFile(path.join(PROJECT, "screens", "report.json"), JSON.stringify(report, null, 2));
  const bad = report.filter(
    (item) =>
      item.error ||
      (item.errors && item.errors.length) ||
      item.overflow > 0 ||
      (item.rawKeys && item.rawKeys.length)
  );
  console.log(`\n${report.length} captures, ${bad.length} with findings. See screens/report.json`);
  if (bad.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
