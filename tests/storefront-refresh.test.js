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

test("desktop storefront opens on categories and uses centred search with category/profile/cart/menu actions", () => {
  assert.ok(store.includes('pathname === "/" && window.matchMedia("(min-width: 1024px)").matches'));
  assert.ok(index.includes('<nav class="desktop-primary-nav" aria-label="Product search">'));
  assert.ok(index.includes('class="route-search-mount"'));
  assert.ok(index.includes('class="header-category-button"'));
  assert.ok(index.includes('class="header-profile-button"'));
  assert.ok(index.includes('id="headerCartBtn"'));
  assert.ok(index.includes('class="menu-toggle"'));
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

test("mobile category hero rotates every seven seconds while desktop retains its three-second shelf", () => {
  assert.match(store, /const showcaseInterval = window\.matchMedia\("\(max-width:1023px\)"\)\.matches \? 7000 : 3000/);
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
