import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [index, store, card, page, css, main, loader] = await Promise.all([
  read("index.html"),
  read("src/store.js"),
  read("src/product-card.js"),
  read("src/product-page.js"),
  read("src/storefront-refresh.css"),
  read("src/main.js"),
  read("src/site-loader.js")
]);

test("desktop storefront opens on categories and uses the categories/about/contact/search header", () => {
  assert.match(store, /pathname === "\/" && window\.matchMedia\("\(min-width: 1024px\)"\)\.matches/);
  assert.match(index, /data-site-route="categories"/);
  assert.match(index, />About<\/a>/);
  assert.match(index, />Contact<\/a>/);
  assert.match(index, /class="route-search-mount"/);
  assert.match(index, /class="header-profile-button"/);
  assert.match(index, /id="headerCartBtn"/);
});

test("catalogue product cards open a dedicated product page before the order form", () => {
  assert.match(card, /const href = "\/product\/" \+ encodeURIComponent\(productSlug\(product\)\)/);
  assert.match(store, /async function loadProductDetails\(\)/);
  assert.match(store, /\/api\/catalog\/product\?reference=/);
  assert.match(page, /product-detail-layout/);
  assert.match(page, /product-purchase-buy/);
  assert.match(page, /data-add-product=/);
});

test("product detail renders customer ratings and horizontal related items", () => {
  assert.match(page, /data-current-rating/);
  assert.match(page, /data-rating-picker/);
  assert.match(page, /data-set-rating/);
  assert.match(page, /data-save-rating/);
  assert.match(page, /product-related-track/);
  assert.match(store, /\/api\/catalog\/ratings\?product_id=/);
  assert.match(store, /apiFetch\("\/api\/catalog\/rating"/);
});

test("desktop category shelf rotates every three seconds and category grid uses four columns", () => {
  assert.match(store, /window\.setInterval\(advanceShowcase, 3000\)/);
  assert.match(css, /grid-template-columns:\s*repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css, /category-photo-showcase/);
});

test("all routes share the white Steptown footer and animated branded loader", () => {
  assert.match(index, /class="steptown-loader"/);
  assert.match(index, /steptown-loader-dots/);
  assert.match(index, /Runda, Rwanda/);
  assert.match(css, /\.site-footer\s*\{[^}]*background:\s*#fff/i);
  assert.match(css, /body\.route-categories \.site-footer,[\s\S]*body\.route-order \.site-footer/);
  assert.match(css, /steptown-loader-dot/);
  assert.match(loader, /steptown-loader/);
  assert.match(main, /storefront-refresh\.css/);
});

test("cart badge is positioned outside the cart icon and desktop detail uses a 70/30 split", () => {
  assert.match(css, /\.header-cart-count\s*\{[^}]*top:\s*-\d+px[^}]*right:\s*-\d+px/s);
  assert.match(css, /grid-template-columns:minmax\(0,7fr\) minmax\(240px,3fr\)/);
  assert.match(css, /#product-grid\.product-grid\.product-detail-grid\s*\{[^}]*grid-template-columns:minmax\(0,1fr\)!important/s);
});

test("mobile Categories restores the 0e7d3e9 single featured product above the two-column list", () => {
  assert.match(store, /desktopShowcase \? orderedItems\.slice\(0, 3\) : orderedItems\.slice\(0, 1\)/);
  assert.match(store, /mostLiked\\s*\\?\\s*\\[mostLiked, \\.\\.\\.items\\.filter/);
  assert.match(css, /@media \(max-width:1023px\)[\s\S]*?body\.route-categories \.category-showcase\.category-photo-showcase\s*\{[^}]*display:grid!important/s);
  assert.doesNotMatch(css, /@media \(max-width:1023px\)[\s\S]*?body\.route-categories \.category-showcase\.category-photo-showcase\s*\{[^}]*display:none!important/s);
  assert.match(css, /@media \(max-width:720px\)[\s\S]*?\.site-header \.header-profile-button\s*\{\s*display:none!important/s);
  assert.match(card, /product-open product-image-link/);
});

test("desktop category hero rotates through three items every three seconds, with four cards per row", () => {
  assert.match(store, /showcaseItems = desktopShowcase \? orderedItems\.slice\(0, 3\)/);
  assert.match(store, /if \(window\.matchMedia\("\(min-width: 1024px\)"\)\.matches\)\s*\{\s*showcaseTimer = window\.setInterval\(advanceShowcase, 3000\)/);
  assert.match(css, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});

test("desktop header is full bleed with centered navigation and right-side profile/cart", () => {
  assert.match(index, /class="header-profile-button"/);
  assert.match(index, /class="header-cart-button"/);
  assert.match(css, /@media \(min-width:1024px\)[\s\S]*?\.site-header \.header-inner\s*\{[^}]*width:100%!important[^}]*padding-left:0!important[^}]*padding-right:0!important/s);
  assert.match(index, /class="route-search-mount"/);
});

test("footer has no outer/bottom padding and remains at page bottom on short routes", () => {
  assert.match(css, /body\s*\{\s*min-height:100vh;\s*display:flex;\s*flex-direction:column;/);
  assert.match(css, /body > main\s*\{\s*flex:1 0 auto;\s*\}/);
  assert.match(css, /body > \.site-footer\s*\{[\s\S]*?margin-top:0!important;[\s\S]*?padding:0!important;/);
  assert.match(css, /\.site-footer \.footer-bottom\s*\{\s*padding-bottom:0!important;/);
});
