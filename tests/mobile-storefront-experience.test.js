import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [store, swipe, swipeCss, refreshCss, loader] = await Promise.all([
  read("src/store.js"),
  read("src/swipe-home.js"),
  read("src/swipe-home.css"),
  read("src/storefront-refresh.css"),
  read("src/site-loader.js")
]);

test("mobile category hero shows a maximum of five listed products and rotates every seven seconds", () => {
  assert.match(store, /nextShowcaseItems = window\.matchMedia\("\(max-width:1023px\)"\)\.matches[\s\S]*?\[\.\.\.items\]\.slice\(0, 5\)/);
  assert.match(store, /window\.matchMedia\("\(max-width:1023px\)"\)\.matches[\s\S]*?slice\(0, 5\)/);
  assert.match(store, /const showcaseInterval = window\.matchMedia\("\(max-width:1023px\)"\)\.matches \? 7000 : 3000/);
  assert.match(refreshCss, /body\.route-categories \.category-showcase\.category-photo-showcase \{ display:grid!important; \}/);
  assert.match(refreshCss, /category-photo-featured-enter/);
});

test("category product cards and the featured hero open the shared swipe-right detail sheet", () => {
  assert.match(store, /categoryRoute && window\.matchMedia\("\(max-width:1023px\)"\)\.matches && categoryProductLink/);
  assert.match(store, /featuredLink && categoryRoute && window\.matchMedia\("\(max-width:1023px\)"\)\.matches/);
  assert.match(store, /openProductInSwipeDetail\(selectedProduct\)/);
  assert.match(store, /openProductInSwipeDetail\(featuredProduct\)/);
  assert.match(swipe, /steptown:open-product-detail/);
  assert.match(swipe, /openProductDetail\(product, event\.detail\?\.liked === true\)/);
  assert.match(swipe, /data-detail-like/);
  assert.match(swipe, /data-rate-product/);
  assert.match(swipe, /data-detail-add/);
  assert.match(swipe, /data-detail-buy/);
  assert.match(swipeCss, /body\.swipe-product-open \.mobile-dock/);
  assert.match(swipeCss, /\.swipe-product-actions\s*\{/);
});

test("route changes do not wait for an artificial loader timer and cart badge sits above the icon", () => {
  assert.doesNotMatch(loader, /setTimeout/);
  assert.match(loader, /DOMContentLoaded/);
  assert.match(swipeCss, /\.mobile-dock \.dock-count\s*\{[^}]*top:-5px!important/);
});
