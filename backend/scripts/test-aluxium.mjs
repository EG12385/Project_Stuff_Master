// Read-only connection test for Aluxium (Odoo XML-RPC).
// Usage (from the backend folder):  node scripts/test-aluxium.mjs
//
// Step 1  Version check. Needs ONLY ALUXIUM_URL. No login is used.
// Step 2  Login with ALUXIUM_DB, ALUXIUM_USERNAME and ALUXIUM_PASSWORD.
// Step 3  Which common models this login may READ, and how many records each has.
//
// Everything is read-only. It prints counts and names, never records, and never the password.
import dotenv from "dotenv";
import { aluxiumConfig, createAluxium } from "../libs/aluxium.js";

dotenv.config({ quiet: true });

const cfg = aluxiumConfig();
if (!cfg.url) {
  console.log("Not ready: ALUXIUM_URL is empty in backend/.env");
  process.exit(2);
}

let client;
try {
  client = createAluxium(cfg);
} catch (e) {
  console.log(e.message);
  process.exit(2);
}

// ---- Step 1: version (no login) ----
console.log(`Server:    ${new URL(cfg.url).host}`);
try {
  const v = await client.version();
  console.log(`Step 1 OK  Aluxium answered. Odoo version ${v.server_version ?? "unknown"}.`);
} catch (e) {
  console.log("Step 1 FAILED  " + e.message);
  console.log("Check ALUXIUM_URL (it should be the address you open Aluxium on, with https://).");
  process.exit(1);
}

// ---- Step 2: login ----
const missing = [["ALUXIUM_USERNAME", cfg.username], ["ALUXIUM_PASSWORD", cfg.password]].filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.log("\nStopping here: " + missing.join(" and ") + " not set yet in backend/.env.");
  console.log("The address works. Add the read-only user and password to continue.");
  process.exit(0);
}
console.log(`Database:  ${cfg.db}`);
try {
  const uid = await client.login();
  console.log(`Step 2 OK  Logged in (user id ${uid}).`);
} catch (e) {
  console.log("Step 2 FAILED  " + e.message);
  process.exit(1);
}

// ---- Step 3: what can this login read? ----
const MODELS = [
  ["helpdesk.ticket", "Helpdesk tickets"],
  ["sale.order", "Sales orders and quotes"],
  ["crm.lead", "CRM leads and opportunities"],
  ["account.move", "Invoices and bills"],
  ["res.partner", "Contacts"],
];
console.log("\nStep 3  What this login can read:");
for (const [model, label] of MODELS) {
  try {
    const ok = await client.canRead(model);
    if (!ok) { console.log(`  - ${label.padEnd(30)} ${model.padEnd(16)} no read access`); continue; }
    const n = await client.count(model);
    console.log(`  - ${label.padEnd(30)} ${model.padEnd(16)} readable, ${n} record(s)`);
  } catch (e) {
    const gone = /doesn.?t exist|not exist|Object .* doesn/i.test(e.message);
    console.log(`  - ${label.padEnd(30)} ${model.padEnd(16)} ${gone ? "not installed here" : "error: " + e.message.slice(0, 90)}`);
  }
}
console.log("\nResult: CONNECTED. The login works and everything above was read-only.");
