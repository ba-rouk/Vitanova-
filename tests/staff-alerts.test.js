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
  assert.ok(staff.includes('navigator.serviceWorker.register("/sw.js", { scope: "/" })'));
  assert.ok(staff.includes("await navigator.serviceWorker.ready"));
  assert.ok(staff.includes("registration.pushManager.getSubscription()"));
  assert.ok(staff.includes("registration.pushManager.subscribe("));
  assert.ok(staff.includes('Notification.permission !== "granted"'));
});

test("staff alert permission is requested from the button flow and failures remain actionable", () => {
  assert.ok(staff.includes('button?.addEventListener("click", event => {'));
  assert.ok(staff.includes("enableAlerts(event.currentTarget)"));
  assert.ok(staff.includes("await Notification.requestPermission()"));
  assert.ok(staff.includes("let alertEnablePending = false"));
  assert.ok(staff.includes("alertEnablePending = false"));
  assert.ok(staff.includes("renderEnableAlertsButton(host, message)"));
  assert.ok(staff.includes('staff-alert-hint" role="alert"'));
  assert.ok(staff.includes("if (data) {"));
});

test("staff alert status checks the signed-in user's saved device subscription", () => {
  assert.ok(staff.includes('.eq("user_id", profile.user_id)'));
  assert.ok(staff.includes('.eq("endpoint", subscription.endpoint)'));
  assert.ok(staff.includes("Alerts on"));
  assert.ok(staff.includes("Notifications are allowed, but this staff account is not connected"));
});

test("staff confirmation and prompt dialogs queue rapid actions and resolve cancel/confirm consistently", () => {
  assert.ok(dialogs.includes("let dialogQueue = Promise.resolve()"));
  assert.ok(dialogs.includes('dialog.querySelector("[data-dialog-cancel]")'));
  assert.ok(dialogs.includes('dialog.addEventListener("cancel"'));
  assert.ok(dialogs.includes('dialog.close("confirm")'));
  assert.ok(dialogs.includes('dialog.close("cancel")'));
  assert.ok(dialogs.includes('typeof dialog.showModal !== "function"'));
  assert.ok(dialogs.includes("const next = dialogQueue.then("));
});

test("staff header uses the round Steptown logo and lowercase wordmark", () => {
  assert.ok(staff.includes('<img class="staff-logo" src="/step-town-logo.png"'));
  assert.ok(staff.includes("<span><b>steptown</b>"));
  assert.ok(staffStyles.includes("border-radius:50%"));
  assert.ok(staffStyles.includes("font:800 23px/1 Inter"));
  assert.ok(staffStyles.includes(".staff-alert-button:disabled"));
});
