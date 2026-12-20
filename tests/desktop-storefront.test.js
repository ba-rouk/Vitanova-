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
  assert.match(indexHtml, /<a class="brand" href="\/"[\s\S]*?</a>/);
  assert.match(indexHtml, /<nav class="desktop-primary-nav"[^>]*>\s*<div class="route-search-mount"></div>/);
  assert.match(indexHtml, /class="header-category-button"/);
  assert.match(indexHtml, /class="header-profile-button"/);
  assert.match(indexHtml, /class="header-cart-button"/);
  assert.match(indexHtml, /class="menu-toggle"/);
});

test("desktop category listing uses four product columns", () => {
  assert.match(refreshCss, /@media \(min-width:1024px\)[\s\S]*?body\.route-categories #product-grid\.product-grid:not\(\.product-detail-grid\)[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
  assert.match(desktopCss, /body\.route-categories #product-grid\.product-grid:not\(\.product-detail-grid\)[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});

test("desktop detail page renders product, same-category suggestions and all other catalogue items", () => {
  assert.match(productPage, /product-detail-top/);
  assert.match(productPage, /product-related-section/);
  assert.match(productPage, /product-other-section/);
  assert.match(storeJs, /const otherProducts = products\.filter/);
  assert.match(storeJs, /otherProducts\s*[,}]/);
  assert.match(desktopCss, /grid-template-columns:minmax\(0,2fr\) minmax\(285px,1fr\)!important/);
  assert.match(desktopCss, /product-other-grid[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});

test("desktop login uses an animated Steptown brand panel and keeps the existing auth actions", () => {
  assert.match(customerJs, /customer-auth-brand-mark[\s\S]*?step-town-logo\.png/);
  assert.match(customerJs, /customer-auth-form-side/);
  assert.match(desktopCss, /@keyframes steptown-auth-red-drift/);
  assert.match(desktopCss, /\.customer-auth-brand::before[\s\S]*?animation:steptown-auth-red-drift/);
  assert.match(customerJs, /\/register\?next=/);
  assert.match(customerJs, /\/staff\/login/);
});

test("new desktop wrappers do not change the locked mobile product and account composition", () => {
  assert.match(desktopCss, /@media \(max-width:1023px\)[\s\S]*?customer-auth-brand \{ display:none!important; \}[\s\S]*?customer-auth-form-side \{ display:contents!important; \}[\s\S]*?product-other-section \{ display:none!important; \}/);
  assert.match(refreshCss, /\.mobile-dock \.mobile-dock-cart \.dock-icon-container \.dock-count[\s\S]*?top:-8px!important/);
  assert.match(refreshCss, /body\.route-categories \.category-photo-featured \.category-featured-info[\s\S]*?background:rgba\(255,255,255,\.94\)!important/);
});
