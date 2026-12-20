import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const indexHtml = read("../index.html");
const desktopCss = read("../src/desktop-storefront.css");
const refreshCss = read("../src/storefront-refresh.css");
const productPage = read("../src/product-page.js");
const storeJs = read("../src/store.js");
const customerJs = read("../src/customer.js");

test("desktop header keeps the brand left, centred search mount and four right-side controls", () => {
  assert.ok(indexHtml.includes('<a class="brand" href="/"'));
  assert.ok(indexHtml.includes('<nav class="desktop-primary-nav" aria-label="Product search">'));
  assert.ok(indexHtml.includes('<div class="route-search-mount"></div>'));
  const category = indexHtml.indexOf('class="header-category-button"');
  const profile = indexHtml.indexOf('class="header-profile-button"');
  const cart = indexHtml.indexOf('class="header-cart-button"');
  const menu = indexHtml.indexOf('class="menu-toggle"');
  assert.ok(category >= 0 && category < profile && profile < cart && cart < menu);
});

test("desktop category listing uses four product columns", () => {
  const fourColumns = "grid-template-columns:repeat(4,minmax(0,1fr))!important";
  assert.ok(refreshCss.includes(fourColumns));
  assert.ok(desktopCss.includes("body.route-categories #product-grid.product-grid:not(.product-detail-grid)"));
  assert.ok(desktopCss.includes(fourColumns));
});

test("desktop detail page renders product, same-category suggestions and all other catalogue items", () => {
  assert.ok(productPage.includes("product-detail-top"));
  assert.ok(productPage.includes("product-related-section"));
  assert.ok(productPage.includes("product-other-section"));
  assert.ok(storeJs.includes("const otherProducts = products.filter"));
  assert.ok(storeJs.includes("otherProducts"));
  assert.ok(desktopCss.includes("grid-template-columns:minmax(0,2fr) minmax(285px,1fr)!important"));
  assert.ok(desktopCss.includes(".product-other-grid"));
  assert.ok(desktopCss.includes("grid-template-columns:repeat(4,minmax(0,1fr))!important"));
});

test("desktop login uses an animated Steptown brand panel and keeps the existing auth actions", () => {
  assert.ok(customerJs.includes("customer-auth-brand-mark"));
  assert.ok(customerJs.includes("step-town-logo.png"));
  assert.ok(customerJs.includes("customer-auth-form-side"));
  assert.ok(desktopCss.includes("@keyframes steptown-auth-red-drift"));
  assert.ok(desktopCss.includes("animation:steptown-auth-red-drift"));
  assert.ok(customerJs.includes("/register?next="));
  assert.ok(customerJs.includes("/staff/login"));
});

test("new desktop wrappers do not change the locked mobile product and account composition", () => {
  assert.ok(desktopCss.includes("@media (max-width:1023px)"));
  assert.ok(desktopCss.includes("body.route-customer-page .customer-auth-brand { display:none!important; }"));
  assert.ok(desktopCss.includes("body.route-customer-page .customer-auth-form-side { display:contents!important; }"));
  assert.ok(desktopCss.includes("body.route-product-detail .product-other-section { display:none!important; }"));
  assert.ok(refreshCss.includes("top:-8px!important"));
  assert.ok(refreshCss.includes("background:rgba(255,255,255,.94)!important"));
});


test("desktop category header matches the shared cart-style header with search and actions visible", () => {
  assert.ok(desktopCss.includes("body:not(.route-customer-page) .site-header"));
  assert.ok(desktopCss.includes("body.route-categories .site-header .desktop-primary-nav"));
  assert.ok(desktopCss.includes("body.route-categories .site-header .route-search-mount > .menu-search"));
  assert.ok(desktopCss.includes("body.route-categories .site-header .header-category-button"));
  assert.ok(desktopCss.includes("body.route-categories .site-header .header-actions .menu-toggle"));
});

test("desktop product rating panel follows the purchase row and does not stretch its height", () => {
  assert.ok(productPage.indexOf('class="product-purchase-rail"') < productPage.indexOf('class="product-rating-panel"'));
  assert.ok(desktopCss.includes("min-height:clamp(350px,27vw,390px)!important"));
  assert.ok(desktopCss.includes("body.route-product-detail .product-rating-panel {"));
  assert.ok(desktopCss.includes("body.route-product-detail .product-rating-panel {\n    order:2!important;"));
  assert.ok(desktopCss.includes("body.route-product-detail .product-purchase-rail { order:3!important; }"));
});

test("login, signup and profile share an exact 50-50 desktop brand and form split", () => {
  assert.ok(desktopCss.includes("grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important"));
  assert.ok(desktopCss.includes("body.route-customer-page .customer-auth-brand"));
  assert.ok(desktopCss.includes("body.route-customer-page .customer-auth-form-side"));
  assert.ok(customerJs.includes('function renderProfile'));
  assert.ok(customerJs.includes('shell('));
});
