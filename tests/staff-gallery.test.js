import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("the staff Gallery feature and page renderer are removed", async () => {
  const source = await readFile(new URL("../src/staff-workspace.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /function galleryPage\\(/);
  assert.doesNotMatch(source, /data-staff-nav="gallery"/);
  assert.doesNotMatch(source, /PATH === "\/staff\/gallery" \? "gallery"/);
  assert.match(source, /PATH === "\/staff\/gallery"\\) \\{ location\.replace\("\/staff\/overview"\)/);
  assert.doesNotMatch(source, /data-gallery-(?:edit|publish|delete|replace|preview)/);
});
