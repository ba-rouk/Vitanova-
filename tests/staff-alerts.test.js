import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

const [staff, dialogs, staffStyles] = await Promise.all([
  read("src/staff-workspace.js"),
  read("src/site-dialogs.js"),
  read("staff.css")
]);

test("staff push alerts wait for an active service worker before subscribing", () => {
  assert.match(staff, /navigator\\.serviceWorker\\.register\\("\\/sw\\.js", \\{ scope: "\\/" \\}\\)/);
  assert.match(staff, /await navigator\\.serviceWorker\\.ready/);
  assert.match(staff, /registration\\.pushManager\\.getSubscription\\(\\)/);
  assert.match(staff, /registration\\.pushManager\\.subscribe\\(/);
  assert.match(staff, /Notification\\.permission !== "granted"/);
});

test("staff alert permission is requested from the button flow and failures remain actionable", () => {
  assert.match(staff, /button\\?\\.addEventListener\\("click", event => \\{[\\s\\S]*?enableAlerts\\(event\\.currentTarget\\)/);
  assert.match(staff, /Notification\\.permission === "granted"[\\s\\S]*?: await Notification\\.requestPermission\\(\\)/);
  assert.match(staff, /let alertEnablePending = false/);
  assert.match(staff, /finally \\{[\\s\\S]*?alertEnablePending = false/);
  assert.match(staff, /renderEnableAlertsButton\\(host, message\\)/);
  assert.match(staff, /staff-alert-hint" role="alert"/);
  assert.match(staff, /data\\?\\.id\\)/);
});

test("staff alert status checks the signed-in user's saved device subscription", () => {
  assert.match(staff, /\\.eq\\("user_id", profile\\.user_id\\)/);
  assert.match(staff, /\\.eq\\("endpoint", subscription\\.endpoint\\)/);
  assert.match(staff, /Alerts on/);
  assert.match(staff, /Notifications are allowed, but this staff account is not connected/);
});

test("staff confirmation and prompt dialogs queue rapid actions and resolve cancel/confirm consistently", () => {
  assert.match(dialogs, /let dialogQueue = Promise\\.resolve\\(\\)/);
  assert.match(dialogs, /dialog\\.querySelector\\("\\[data-dialog-cancel\\]"\\)/);
  assert.match(dialogs, /dialog\\.addEventListener\\("cancel"/);
  assert.match(dialogs, /dialog\\.close\\("confirm"\\)/);
  assert.match(dialogs, /dialog\\.close\\("cancel"\\)/);
  assert.match(dialogs, /typeof dialog\\.showModal !== "function"/);
  assert.match(dialogs, /const next = dialogQueue\\.then\\(/);
});

test("staff header uses the round Steptown logo and lowercase wordmark", () => {
  assert.match(staff, /<img class="staff-logo" src="\\/step-town-logo\\.png"/);
  assert.match(staff, /<span><b>steptown<\\/b>/);
  assert.match(staffStyles, /\\.staff-logo\\s*\\{[\\s\\S]*?border-radius:50%/);
  assert.match(staffStyles, /\\.staff-brand b\\s*\\{[\\s\\S]*?font:800 23px\\/1 Inter/);
  assert.match(staffStyles, /\\.staff-alert-button:disabled\\s*\\{[\\s\\S]*?cursor:progress/);
});
