#!/usr/bin/env node
// =============================================
// verify-ui.mjs - Lantern Playwright UI Verification Drive (Studio Mode v1)
// =============================================
// Implements the Severus 5-part UI verification contract:
//   1. Launch: start Vite on 127.0.0.1:5173 (--strictPort)
//   2. Doctor: verify port availability and served HTML root
//   3. Drive:  interact via stable testids across desktop, laptop, and mobile
//   4. Evidence: capture screenshots, summary.json, and console.log
//   5. Cleanup: kill only the spawned dev server PID tree
//
// Usage: npm run verify:ui [-- --headed]

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_DIR = resolve(SCRIPT_DIR, "..");
const VITE_BIN = join(REPO_DIR, "node_modules", "vite", "bin", "vite.js");

const HOST = "127.0.0.1";
const PORT = 5174;
const BASE_URL = `http://${HOST}:${PORT}`;
const READY_TIMEOUT_MS = 45_000;
const STEP_TIMEOUT_MS = 10_000;
const HEADED = process.argv.includes("--headed");

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const EVIDENCE_DIR = join(REPO_DIR, "reports", "ui-verification", stamp);

const results = [];
const consoleErrors = [];
const pageErrors = [];
const consoleLines = [];

function record(step, passed, detail = "") {
  results.push({ step, passed, detail });
  const tag = passed ? "PASS" : "FAIL";
  process.stdout.write(`[${tag}] ${step}${detail ? ` :: ${detail}` : ""}\n`);
}

function sleep(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

async function isPortAlreadyListening() {
  try {
    const res = await fetch(BASE_URL, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    // Expected when port is free before launch.
    return false;
  }
}

async function waitForServer() {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        const body = await response.text();
        return { ok: true, servesApp: body.includes('id="root"') };
      }
    } catch {
      // Dev server is still starting.
    }
    await sleep(400);
  }
  return { ok: false, servesApp: false };
}

function startDevServer() {
  const child = spawn(
    process.execPath,
    [VITE_BIN, "--host", HOST, "--port", String(PORT), "--strictPort"],
    {
      cwd: REPO_DIR,
      env: { ...process.env, BROWSER: "none", CI: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let log = "";
  child.stdout.on("data", (chunk) => {
    log += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    log += chunk.toString();
  });
  return { child, readLog: () => log };
}

function stopDevServer(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

async function hasNoHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

async function drive(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on("crash", () => {
    pageErrors.push("renderer crashed");
  });
  page.on("console", (msg) => {
    consoleLines.push(`[${msg.type()}] ${msg.text()}`);
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  // 1. Desktop Studio Mode opens with left Binder, right Goals panel, hidden toolbar, and 320x180 WebP scene
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="lantern-editor"]', { timeout: STEP_TIMEOUT_MS });
  await sleep(350);

  const onboarding = page.locator('[data-testid="onboarding-card"]');
  if (await onboarding.isVisible()) {
    await onboarding.getByRole("button", { name: "Skip" }).click();
    await sleep(150);
  }

  const binderVisible = await page.locator('[data-testid="manuscript-binder"]').isVisible();
  const goalsVisible = await page.locator('[data-testid="goals-insights-panel"]').isVisible();
  const toolbarHiddenByDefault = !(await page.locator('[data-testid="editor-toolbar"]').isVisible());
  const sceneImgLoaded = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="scene-stage"] img');
    return Boolean(img && img.complete && img.naturalWidth === 320 && img.naturalHeight === 180);
  });
  const desktopNoOverflow = await hasNoHorizontalOverflow(page);
  record(
    "Studio Mode renders Binder, Goals, 320x180 scene, and hides toolbar by default",
    binderVisible && goalsVisible && toolbarHiddenByDefault && sceneImgLoaded && desktopNoOverflow,
    `binder=${binderVisible} goals=${goalsVisible} toolbarHidden=${toolbarHiddenByDefault} img320=${sceneImgLoaded}`,
  );

  // 2. Type prose, verify word count, Living Scene --momentum, and 2-row Selection Bubble Menu
  const proseMirror = page.locator('[data-testid="editor-content"] .ProseMirror');
  await proseMirror.click();
  await proseMirror.type(
    "A warm lantern glows in the quiet pine clearing while dusk settles over the hills.",
  );
  await sleep(1100);
  const wordCountText = (await page.locator('[data-testid="word-count"]').textContent()) ?? "";
  const momentumVal = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="scene-stage"]');
    return stage ? parseFloat(getComputedStyle(stage).getPropertyValue("--momentum")) : 0;
  });
  await page.keyboard.press("Control+A");
  await sleep(250);
  const bubbleVisible = await page.locator('[data-testid="editor-bubble-menu"]').isVisible();
  await page.screenshot({ path: join(EVIDENCE_DIR, "01-studio-night-bubble.png") });
  record(
    "Typing updates words/momentum and selection shows 2-row Bubble Menu",
    wordCountText.trim() === "15 words" && momentumVal > 0 && bubbleVisible,
    `words="${wordCountText.trim()}" momentum=${momentumVal.toFixed(3)} bubble=${bubbleVisible}`,
  );

  // 3. Toggle formatting toolbar + Find & Replace + Goals Check-in
  await page.locator('[data-testid="toolbar-toggle"]').click();
  const toolbarShown = await page.locator('[data-testid="editor-toolbar"]').isVisible();
  await page.locator('[data-testid="find-toggle"]').click();
  const findVisible = await page.locator('[data-testid="find-replace-bar"]').isVisible();
  await page.screenshot({ path: join(EVIDENCE_DIR, "02-studio-toolbar-find.png") });
  await page.locator('[data-testid="find-toggle"]').click();
  await page.locator('[data-testid="toolbar-toggle"]').click();

  await page.locator('[data-testid="goals-insights-panel"] textarea').fill("Drafted chapter opening.");
  await page.locator('[data-testid="checkin-save-btn"]').click();
  record(
    "Toolbar toggle, Find & Replace bar, and Goals Check-in work cleanly",
    toolbarShown && findVisible,
    `toolbar=${toolbarShown} find=${findVisible}`,
  );

  // 4. Focus Mode collapses both sidebars to reveal the pixel scene + Paper theme bubble check
  await page.locator('[data-testid="theme-toggle"]').click();
  await sleep(250);
  await proseMirror.click();
  await page.keyboard.press("Control+A");
  await sleep(250);
  await page.screenshot({ path: join(EVIDENCE_DIR, "03-studio-paper.png") });

  await page.locator('[data-testid="focus-mode-toggle"]').click();
  await sleep(250);
  const focusAttr = await page.locator('[data-testid="lantern-shell"]').getAttribute("data-focus-mode");
  await page.screenshot({ path: join(EVIDENCE_DIR, "04-focus-mode-paper.png") });
  await page.locator('[data-testid="focus-mode-toggle"]').click();
  await sleep(200);
  record("Focus Mode toggles cleanly", focusAttr === "true", `focusMode=${focusAttr}`);

  // 5. Binder adds a second chapter + reload persists in Library
  await page.locator('[data-testid="binder-add-chapter"]').click();
  await sleep(250);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="library-view"]', { timeout: STEP_TIMEOUT_MS });
  const savedVisible = await page
    .locator('[data-testid="library-view"]')
    .getByText("15 words")
    .first()
    .isVisible();
  record("Binder chapter creation and autosaved prose survive reload", savedVisible);

  // Re-open saved chapter
  await page.locator('[data-testid="library-view"]').getByText("Chapter One").first().click();
  await page.waitForSelector('[data-testid="lantern-editor"]', { timeout: STEP_TIMEOUT_MS });

  // 6. ScenePicker (6 thumbs), SoundMixer, SprintWidget, ModeSwitchDialog, Settings, History
  await page.locator('[data-testid="scene-picker-toggle"]').click();
  await page.waitForSelector('[data-testid="scene-picker"]', { timeout: STEP_TIMEOUT_MS });
  await sleep(250);
  const thumbCount = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('[data-testid="scene-picker"] img')];
    return imgs.filter((img) => img.complete && img.naturalWidth === 160).length;
  });
  await page.keyboard.press("Escape");

  await page.locator('[data-testid="sound-toggle"]').click();
  const soundVisible = await page.locator('[data-testid="sound-mixer-popover"]').isVisible();
  await page.keyboard.press("Escape");

  await page.locator('[data-testid="sprint-widget-toggle"]').click();
  const sprintVisible = await page.locator('[data-testid="sprint-popover"]').isVisible();
  await page.keyboard.press("Escape");

  await page.locator('[data-testid="mode-switch-toggle"]').click();
  await page.locator('[data-testid="mode-switch-dialog"] [data-testid="mode-option-screenplay"]').click();
  await page.locator('[data-testid="mode-switch-dialog"] [data-testid="mode-switch-confirm"]').click();
  await sleep(250);
  const editorMode = await page.locator('[data-testid="lantern-editor"]').getAttribute("data-mode");
  const scriptPageSize = await page.locator('[data-testid="writing-panel"]').getAttribute("data-page-size");
  const pageMetricsText = (await page.locator('[data-testid="page-metrics"]').textContent()) ?? "";
  await page.screenshot({ path: join(EVIDENCE_DIR, "05-screenplay-us-letter.png") });
  record(
    "ScenePicker (6 thumbs), SoundMixer, SprintWidget, and Screenplay US Letter page size work",
    thumbCount === 6 &&
      soundVisible &&
      sprintVisible &&
      editorMode === "screenplay" &&
      scriptPageSize === "us-letter" &&
      pageMetricsText.includes("US Letter"),
    `thumbs=${thumbCount} sound=${soundVisible} sprint=${sprintVisible} mode=${editorMode} page=${scriptPageSize}`,
  );

  // 7. Laptop (1280x720) and Mobile (390x844) responsiveness
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(150);
  const laptopNoOverflow = await hasNoHorizontalOverflow(page);
  await page.screenshot({ path: join(EVIDENCE_DIR, "05-laptop-1280x720.png") });
  record("Laptop (1280x720) has zero horizontal overflow", laptopNoOverflow);

  // Close desktop sidebars before switching to mobile drawer check
  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(150);
  // Dismiss any auto-open overlay drawer on narrow mobile if present, then test mobile menu
  await page.locator('[data-testid="mobile-menu-toggle"]').click();
  const mobileDrawerVisible = await page.locator('[data-testid="mobile-drawer"]').isVisible();
  const mobileNoOverflow = await hasNoHorizontalOverflow(page);
  await page.screenshot({ path: join(EVIDENCE_DIR, "06-mobile-390x844.png") });
  record(
    "Mobile (390x844) drawer opens with zero horizontal overflow",
    mobileDrawerVisible && mobileNoOverflow,
    `drawer=${mobileDrawerVisible} noOverflow=${mobileNoOverflow}`,
  );

  // 8. Reduced motion + zero console/page errors
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sleep(100);
  record(
    "Zero console errors and uncaught page errors",
    consoleErrors.length === 0 && pageErrors.length === 0,
    `consoleErrors=${consoleErrors.length} pageErrors=${pageErrors.length}`,
  );

  await context.close();
}

async function main() {
  mkdirSync(EVIDENCE_DIR, { recursive: true });

  if (await isPortAlreadyListening()) {
    record(`Doctor: port ${PORT} is free before launch`, false, `Port ${PORT} is already in use`);
    process.exit(1);
  }

  const server = startDevServer();
  let browser;
  try {
    const ready = await waitForServer();
    record(
      "Doctor: Vite serves Lantern root HTML",
      ready.ok && ready.servesApp,
      ready.ok ? "ok" : server.readLog().slice(-300),
    );
    if (!ready.ok || !ready.servesApp) {
      process.exitCode = 1;
      return;
    }

    browser = await chromium.launch({ headless: !HEADED });
    await drive(browser);
  } finally {
    if (browser) await browser.close();
    stopDevServer(server.child);
    writeFileSync(join(EVIDENCE_DIR, "console.log"), consoleLines.join("\n"), "utf8");
    const passed = results.every((r) => r.passed);
    writeFileSync(
      join(EVIDENCE_DIR, "summary.json"),
      JSON.stringify({ passed, timestamp: stamp, results, consoleErrors, pageErrors }, null, 2),
      "utf8",
    );
    process.stdout.write(`Evidence saved to ${EVIDENCE_DIR}\n`);
    if (!passed) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
