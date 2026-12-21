#!/usr/bin/env node
// MerBleu end-to-end driver: makes a sample threat report PDF, logs in through
// the UI, uploads the PDF, checks the IOCs it extracts, approves one, and
// screenshots every step. Needs the app already listening (npm run dev).
//
//   node .claude/skills/run-merbleu/driver.mjs [--url http://localhost:3000] [--out /tmp/merbleu-shots]
//   node .claude/skills/run-merbleu/driver.mjs --pdf-only   # just write the sample PDF
//
// Exit code 0 = flow passed. Non-zero = a step failed (message says which).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

// Playwright is not a project dependency. createRequire honours NODE_PATH /
// global installs (ESM `import` does not), so a preinstalled copy is found.
// Without PLAYWRIGHT_BROWSERS_PATH, Playwright looks in ~/.cache/ms-playwright
// and fails with "Executable doesn't exist". The Claude container keeps its
// browsers in /opt/pw-browsers. Set it BEFORE requiring playwright: the
// browser registry reads it at module load.
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync("/opt/pw-browsers")) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = "/opt/pw-browsers";
}
const { chromium } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const BASE = opt("--url", "http://localhost:3000");
const OUT = opt("--out", "/tmp/merbleu-shots");
const USER = opt("--user", "analyst");
const PASS = opt("--pass", "changeme123");
fs.mkdirSync(OUT, { recursive: true });

// Defanged + plain IOCs, plus noise the extractor must drop.
const EXPECT = {
  ip: ["185.220.101.45", "45.153.160.2"],
  domain: ["evil-c2.xyz", "update-checker.top"],
  url: ["http://evil-c2.xyz/gate.php"],
  hash: ["44d88612fea8a8f36de82e1278abb02f"],
  cve: ["CVE-2024-3400"],
};
const DROPPED = ["192.168.1.10", "report.pdf"];

const SAMPLE_HTML = `<html><body style="font-family:sans-serif">
<h1>Operation Driver Test</h1>
<p>C2 server 185[.]220[.]101[.]45 and backup 45.153.160.2 were observed.</p>
<p>Domains: evil-c2[.]xyz, update-checker.top</p>
<p>Payload URL: hxxp://evil-c2[.]xyz/gate.php</p>
<p>Dropper MD5: 44d88612fea8a8f36de82e1278abb02f</p>
<p>Initial access exploited CVE-2024-3400.</p>
<p>Internal host 192.168.1.10 and attachment report.pdf are noise.</p>
</body></html>`;

let step = 0;
async function shot(page, name) {
  const file = path.join(OUT, `${String(++step).padStart(2, "0")}-${name}.png`);
  // caret:"initial" - the default ("hide") injects caret-color into inputs; if
  // React has not hydrated yet that shows up as a hydration-mismatch error.
  await page.screenshot({ path: file, fullPage: true, caret: "initial" });
  console.log(`  screenshot ${file}`);
}

let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  // 1. sample PDF, rendered by Chromium itself (no extra deps)
  await page.setContent(SAMPLE_HTML);
  const pdfPath = path.join(OUT, "sample-report.pdf");
  await page.pdf({ path: pdfPath, format: "A4" });
  console.log(`sample PDF -> ${pdfPath}`);
  if (args.includes("--pdf-only")) process.exit(0);

  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  // 2. login (unauthenticated / redirects to /login)
  console.log("login");
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/login", { timeout: 60000 });
  await page.locator("#username").waitFor();
  await shot(page, "login");
  await page.fill("#username", USER);
  await page.fill("#password", PASS);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 60000 });
  await page.getByText("최근", { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {});
  await shot(page, "dashboard");

  // 3. upload
  console.log("upload report");
  await page.goto(BASE + "/reports/new");
  await page.locator('input[name="title"]').waitFor({ timeout: 60000 });
  await page.setInputFiles('input[type="file"]', pdfPath);
  await page.fill('input[name="title"]', "Driver smoke " + new Date().toISOString());
  await page.fill('input[name="source"]', "run-merbleu driver");
  await page.selectOption('select[name="severity"]', "high");
  await shot(page, "new-report-filled");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/reports\/\d+$/, { timeout: 90000 });
  await page.getByText("추출된 침해지표").waitFor({ timeout: 60000 });
  console.log(`  report page ${page.url()}`);

  // 4. verify extraction
  const values = await page.locator("tbody code").allInnerTexts();
  console.log(`  extracted ${values.length}: ${values.join(", ")}`);
  const missing = Object.values(EXPECT).flat().filter((v) => !values.includes(v));
  const leaked = DROPPED.filter((v) => values.includes(v));
  await shot(page, "report-detail");
  if (missing.length) throw new Error(`IOCs not extracted: ${missing.join(", ")}`);
  if (leaked.length) throw new Error(`noise not filtered: ${leaked.join(", ")}`);

  // 5. approve the first indicator through the row button
  console.log("approve first indicator");
  const row = page.locator("tbody tr").first();
  await row.getByRole("button", { name: "승인", exact: true }).click();
  await row.getByRole("button", { name: "되돌리기" }).waitFor({ timeout: 15000 });
  await shot(page, "after-approve");

  if (errors.length) {
    console.log("browser console errors:\n  " + errors.join("\n  "));
    throw new Error(`${errors.length} console error(s)`);
  }
  console.log(`PASS - screenshots in ${OUT}`);
} catch (e) {
  console.error("FAIL:", e.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
