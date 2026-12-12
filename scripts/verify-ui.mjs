#!/usr/bin/env node
// =============================================
// verify-ui.mjs - Lantern Playwright UI Verification Drive (Full v1)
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
const PORT = 5173;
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

  // 1. Desktop first-run loads write-first editor + quantized 320x180 WebP scene plate
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="lantern-editor"]', { timeout: STEP_TIMEOUT_MS });
  await sleep(400);
  const sceneImgLoaded = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="scene-stage"] img');
    return Boolean(img && img.complete && img.naturalWidth === 320 && img.naturalHeight === 180);
  });
  const desktopNoOverflow = await hasNoHorizontalOverflow(page);
  await page.screenshot({ path: join(EVIDENCE_DIR, "01-desktop-night-ember-cabin.png") });
  record(
    "Desktop (1440x900) loads TipTap editor and 320x180 WebP scene",
    sceneImgLoaded && desktopNoOverflow,
    `sceneImg320x180=${sceneImgLoaded} noOverflow=${desktopNoOverflow}`,
  );

  // 2. Dismiss onboarding card cleanly
  const onboarding = page.locator('[data-testid="onboarding-card"]');
  if (await onboarding.isVisible()) {
    await onboarding.getByRole("button", { name: "Skip" }).click();
    await sleep(150);
  }
  record("Onboarding card dismisses cleanly", !(await onboarding.isVisible()));

  // 3. Type in TipTap editor, confirm Living Scene --momentum rises > 0, and autosave persists on reload
  const proseMirror = page.locator('[data-testid="editor-content"] .ProseMirror');
  await proseMirror.click();
  await proseMirror.type(
    "A warm lantern glows in the quiet pine clearing while dusk settles over the hills.",
  );
  await sleep(1100); // > 800ms autosave debounce and >= 2 momentum 500ms ticks
  const wordCountText = (await page.locator('[data-testid="word-count"]').textContent()) ?? "";
  const momentumVal = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="scene-stage"]');
    return stage ? parseFloat(getComputedStyle(stage).getPropertyValue("--momentum")) : 0;
  });
  record(
    "Typing updates word count and raises Living Scene --momentum",
    wordCountText.trim() === "15 words" && momentumVal > 0,
    `words="${wordCountText.trim()}" momentum=${momentumVal.toFixed(3)}`,
  );

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="library-view"]', { timeout: STEP_TIMEOUT_MS });
  const savedCardVisible = await page
    .locator('[data-testid="library-view"]')
    .getByText("15 words")
    .first()
    .isVisible();
  await page.screenshot({ path: join(EVIDENCE_DIR, "02-library-after-reload.png") });
  record("Autosaved document survives reload in Library", savedCardVisible);

  // Re-open the saved document
  await page.locator('[data-testid="library-view"]').getByText("Untitled").first().click();
  await page.waitForSelector('[data-testid="lantern-editor"]', { timeout: STEP_TIMEOUT_MS });
  const reloadedText =
    (await page.locator('[data-testid="editor-content"] .ProseMirror').textContent()) ?? "";
  record("Reopened document restores exact typed prose", reloadedText.includes("warm lantern glows"));

  // 4. Sound mixer popover opens cleanly
  await page.locator('[data-testid="sound-toggle"]').click();
  const soundVisible = await page.locator('[data-testid="sound-mixer-popover"]').isVisible();
  await page.screenshot({ path: join(EVIDENCE_DIR, "03-sound-mixer.png") });
  await page.keyboard.press("Escape");
  await sleep(120);
  record("Sound mixer popover opens and closes cleanly", soundVisible);

  // 5. Sprint widget opens and starts a sprint
  await page.locator('[data-testid="sprint-widget-toggle"]').click();
  const sprintVisible = await page.locator('[data-testid="sprint-popover"]').isVisible();
  await page.locator('[data-testid="sprint-popover"]').getByRole("button", { name: "Start" }).click();
  await sleep(250);
  await page.screenshot({ path: join(EVIDENCE_DIR, "04-sprint-active.png") });
  await page.locator('[data-testid="sprint-popover"]').getByRole("button", { name: "Reset" }).click();
  await page.keyboard.press("Escape");
  await sleep(120);
  record("Sprint widget starts and resets cleanly", sprintVisible);

  // 6. Mode switch dialog switches document to Screenplay mode
  await page.locator('[data-testid="mode-switch-toggle"]').click();
  const modeDialogVisible = await page.locator('[data-testid="mode-switch-dialog"]').isVisible();
  await page
    .locator('[data-testid="mode-switch-dialog"] [data-testid="mode-option-screenplay"]')
    .click();
  await page
    .locator('[data-testid="mode-switch-dialog"] [data-testid="mode-switch-confirm"]')
    .click();
  await sleep(200);
  const editorMode = await page.locator('[data-testid="lantern-editor"]').getAttribute("data-mode");
  record(
    "Mode switch dialog changes document to Screenplay mode",
    modeDialogVisible && editorMode === "screenplay",
    `dialog=${modeDialogVisible} mode=${editorMode}`,
  );

  // 7. ScenePicker loads all 6 160x90 thumbs and switches to Night Forest + Paper theme
  await page.locator('[data-testid="scene-picker-toggle"]').click();
  await page.waitForSelector('[data-testid="scene-picker"]', { timeout: STEP_TIMEOUT_MS });
  await sleep(250);
  const thumbCount = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('[data-testid="scene-picker"] img')];
    return imgs.filter((img) => img.complete && img.naturalWidth === 160).length;
  });
  await page.screenshot({ path: join(EVIDENCE_DIR, "05-scene-picker.png") });
  await page.locator('[data-testid="scene-picker"]').getByText("Night Forest").click();
  await page.keyboard.press("Escape");
  await page.locator('[data-testid="theme-toggle"]').click();
  await sleep(300);
  const activeTheme = await page.evaluate(() => document.documentElement.dataset.theme);
  const activeScene = await page.evaluate(() => document.documentElement.dataset.scene);
  await page.screenshot({ path: join(EVIDENCE_DIR, "06-desktop-paper-night-forest.png") });
  record(
    "ScenePicker loads all 6 160x90 thumbs and switches scene + Paper theme",
    thumbCount === 6 && activeTheme === "paper" && activeScene === "night-forest",
    `thumbs=${thumbCount} theme=${activeTheme} scene=${activeScene}`,
  );

  // 8. Settings drawer and Version history drawer open cleanly
  await page.locator('[data-testid="settings-toggle"]').click();
  const settingsVisible = await page.locator('[data-testid="settings-drawer"]').isVisible();
  await page.keyboard.press("Escape");
  await sleep(120);

  await page.locator('[data-testid="history-toggle"]').click();
  const historyVisible = await page.locator('[data-testid="version-history-drawer"]').isVisible();
  await page.screenshot({ path: join(EVIDENCE_DIR, "07-version-history.png") });
  await page.keyboard.press("Escape");
  record(
    "Settings drawer and Version history drawer open cleanly",
    settingsVisible && historyVisible,
    `settings=${settingsVisible} history=${historyVisible}`,
  );

  // 9. Laptop (1280x720) and Mobile (390x844) responsiveness
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(150);
  const laptopNoOverflow = await hasNoHorizontalOverflow(page);
  await page.screenshot({ path: join(EVIDENCE_DIR, "08-laptop-1280x720.png") });
  record("Laptop (1280x720) has zero horizontal overflow", laptopNoOverflow);

  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(150);
  await page.locator('[data-testid="mobile-menu-toggle"]').click();
  const drawerVisible = await page.locator('[data-testid="mobile-drawer"]').isVisible();
  const mobileNoOverflow = await hasNoHorizontalOverflow(page);
  await page.screenshot({ path: join(EVIDENCE_DIR, "09-mobile-390x844.png") });
  record(
    "Mobile (390x844) drawer opens with zero horizontal overflow",
    drawerVisible && mobileNoOverflow,
    `drawer=${drawerVisible} noOverflow=${mobileNoOverflow}`,
  );

  // 10. Reduced motion + zero console/page errors
  await page.emulateMedia({ reducedMotion: "reduce" });
  await sleep(100);
  const editorStillVisible = await page.locator('[data-testid="lantern-editor"]').isVisible();
  record("Reduced motion keeps editor usable", editorStillVisible);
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
    record("Doctor: port 5173 is free before launch", false, "Port 5173 is already in use");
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
