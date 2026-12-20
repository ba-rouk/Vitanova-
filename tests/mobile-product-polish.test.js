import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [index, swipeCss, refreshCss] = await Promise.all([
  read("index.html"),
  read("src/swipe-home.css"),
  read("src/storefront-refresh.css")
]);

test("mobile header hides the profile button while the mobile dock retains its profile destination", () => {
  assert.match(swipeCss, /@media \(max-width:720px\)[\s\S]*?\.site-header \.header-profile-button \{ display:none!important; \}/);
  const dock = index.match(/<nav class="mobile-dock"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.match(dock, /data-dock-route="profile"/);
});

test("cart badge is positioned over the cart icon circle holder, outside the icon stroke", () => {
  const cart = index.match(/<a href="\/cart" class="mobile-dock-cart"[\s\S]*?<\/a>/)?.[0] || "";
  assert.match(cart, /class="dock-icon-container"/);
  assert.match(cart, /id="mobile-cart-count"/);
  assert.match(cart, /dock-icon-container[\s\S]*?dock-count/);
  assert.match(swipeCss, /\.mobile-dock \.mobile-dock-cart \.dock-icon-container \.dock-count\s*\{[\s\S]*?top:-3px!important[\s\S]*?right:-4px!important/);
});

test("mobile category hero is taller and removes both the add button and favourite heart", () => {
  assert.match(swipeCss, /body\.route-categories \.category-photo-featured \{[\s\S]*?min-height:295px!important/);
  assert.match(swipeCss, /grid-template-rows:clamp\(210px,60vw,250px\) auto!important/);
  assert.match(swipeCss, /body\.route-categories \.category-featured-add,[\s\S]*?\.category-featured-favourite \{[\s\S]*?display:none!important/);
  assert.match(swipeCss, /body\.route-categories \.category-featured-info \{[\s\S]*?padding:8px 13px!important/);
  assert.match(refreshCss, /category-photo-featured/);
});

test("mobile rating stars stay compact inside their rating cell and Save rating sits below in green", () => {
  assert.match(swipeCss, /#swipe-product-overlay \.swipe-product-rating \.swipe-rating-picker:not\(\[hidden\]\) \{[\s\S]*?grid-template-columns:minmax\(0,1fr\)!important/);
  assert.match(swipeCss, /#swipe-product-overlay \.swipe-rating-stars button \{[\s\S]*?width:16px!important[\s\S]*?height:18px!important/);
  assert.match(swipeCss, /#swipe-product-overlay \.swipe-rating-picker-actions \{[\s\S]*?flex-direction:column!important/);
  assert.match(swipeCss, /#swipe-product-overlay \.swipe-product-rating \.swipe-rating-picker-actions \[data-save-rating\] \{[\s\S]*?background:#15803d!important/);
});


test("mobile cart badge floats beyond the cart icon circle and remains above the dock", () => {
  assert.match(refreshCss, /\.mobile-dock \.mobile-dock-cart \.dock-icon-container \.dock-count\s*\{[\s\S]*?top:-8px!important[\s\S]*?right:-8px!important[\s\S]*?z-index:999!important/);
  assert.match(refreshCss, /\.mobile-dock \.mobile-dock-cart \.dock-icon-container \{[\s\S]*?overflow:visible!important/);
});

test("mobile category hero uses one full-bleed image with the details panel floating over it", () => {
  assert.match(refreshCss, /body\.route-categories \.category-photo-featured \{[\s\S]*?display:block!important[\s\S]*?height:clamp\(320px,92vw,390px\)!important[\s\S]*?grid-template-rows:none!important/);
  assert.match(refreshCss, /body\.route-categories \.category-photo-featured-image \{[\s\S]*?position:absolute!important[\s\S]*?inset:0!important[\s\S]*?height:100%!important/);
  assert.match(refreshCss, /body\.route-categories \.category-photo-featured \.category-featured-info \{[\s\S]*?position:absolute!important[\s\S]*?bottom:11px!important[\s\S]*?background:rgba\(255,255,255,\.94\)!important/);
});
