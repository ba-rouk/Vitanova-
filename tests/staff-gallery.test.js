import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("the staff Gallery feature and page renderer are removed", async () => {
  const source = await readFile(new URL("../src/staff-workspace.js", import.meta.url), "utf8");
  assert.equal(source.includes("function galleryPage("), false);
  assert.equal(source.includes('data-staff-nav="gallery"'), false);
  assert.equal(source.includes('PATH === "/staff/gallery" ? "gallery"'), false);
  assert.ok(source.includes('PATH === "/staff/gallery") { location.replace("/staff/overview")'));
  assert.equal(source.includes("data-gallery-edit"), false);
  assert.equal(source.includes("data-gallery-publish"), false);
  assert.equal(source.includes("data-gallery-delete"), false);
});
