import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [
  index, store, card, page, css, main, loader, server, desktopSearch,
  cart, order, swipe, swipeStyles, cardStyles
] = await Promise.all([
  read("index.html"),
  read("src/store.js"),
  read("src/product-card.js"),
  read("src/product-page.js"),
  read("src/storefront-refresh.css"),
  read("src/main.js"),
  read("src/site-loader.js"),
  read("server.js"),
  read("src/desktop-search.js"),
  read("src/cart-page.js"),
  read("src/order-page.js"),
  read("src/swipe-home.js"),
  read("src/swipe-home.css"),
  read("src/product-cards.css")
]);

test("desktop entry and brand links open Categories, with the requested navigation", () => {
  assert.match(store, /pathname === "\/" && window\.matchMedia\("\(min-width: 1024px\)"\)\.matches/);
  assert.match(index, /class="brand" href="\/"/);
  assert.match(index, /data-site-route="categories"/);
  assert.match(index, /href="\/categories#footer-about">About<\/a>/);
  assert.match(index, /href="\/categories#footer-contact">Contact<\/a>/);
  assert.match(index, /class="route-search-mount"/);
  assert.match(index, /class="header-profile-button"/);
  assert.match(index, /class="header-cart-button"/);
  assert.match(index, /id="headerCartBtn"/);
});

test("desktop search is debounced, returns six live product matches and filters Categories on Enter", () => {
  assert.match(main, /desktop-search\.js/);
  assert.match(desktopSearch, /setTimeout\(\(\) => void search\(query\), 240\)/);
  assert.match(desktopSearch, /new URLSearchParams\(\{limit:"6", offset:"0", q:query\}\)/);
  assert.match(desktopSearch, /products\.slice\(0, 6\)/);
  assert.match(desktopSearch, /No matches/);
  assert.match(desktopSearch, /window\.location\.assign\("\/categories\?q="/);
  assert.match(server, /category_id\.in\.\(/);
  assert.match(server, /description\.ilike/);
});

test("product cards and Home swipe-right use the same full item route", () => {
  assert.match(card, /const href = "\/product\/" \+ encodeURIComponent\(productSlug\(product\)\)/);
  assert.match(store, /async function loadProductDetails\(\)/);
  assert.match(store, /\/api\/catalog\/product\?reference=/);
  assert.match(swipe, /window\.location\.assign\("\/product\/" \+ encodeURIComponent\(reference\)\)/);
  assert.doesNotMatch(server, /if\(req\.method==="GET"&&route\.startsWith\("\/product\/"\)\)\s*\{[\s\S]*?Location:/);
  assert.match(server, /decoded\.startsWith\("\/product\/"\)/);
});

test("shared item page contains gallery, category details, real ratings and related products", () => {
  assert.match(page, /product-detail-layout/);
  assert.match(page, /product-rating-panel/);
  assert.match(page, /data-current-rating/);
  assert.match(page, /data-product-info-rating/);
  assert.match(page, /data-rating-picker/);
  assert.match(page, /data-set-rating/);
  assert.match(page, /data-save-rating/);
  assert.match(page, /No ratings yet/);
  assert.match(page, /product-detail-info-grid/);
  assert.match(page, /Delivery/);
  assert.match(page, /Category/);
  assert.match(page, /More in /);
  assert.match(page, /product-related-track/);
  assert.match(page, /data-related-scroll/);
  assert.match(page, /product-detail-mobile-like/);
  assert.match(page, /product-detail-mobile-buy/);
  assert.match(page, /product-detail-mobile-add/);
  assert.match(store, /get_store_product_rating_summary|\/api\/catalog\/ratings\?product_id=/);
  assert.match(store, /apiFetch\("\/api\/catalog\/rating"/);
  assert.match(store, /No ratings yet/);
});

test("desktop hero uses one database-first product from each named category and rotates with pause/dots", () => {
  assert.match(store, /categories\s*\.map\(category => \[\.\.\.uniqueProducts\.values\(\)\]\.find/);
  assert.match(store, /String\(item\.category_id\) === String\(category\.id\)/);
  assert.match(store, /Featured products from Catering, Barbecue and Cake/);
  assert.match(store, /window\.setInterval\(advanceShowcase, 3000\)/);
  assert.match(store, /categoryShowcase\.addEventListener\("mouseenter"/);
  assert.match(store, /categoryShowcase\.addEventListener\("mouseleave"/);
  assert.match(store, /data-category-featured-dot/);
  assert.match(css, /@media\(min-width:1024px\)\{[\s\S]*?body\.route-categories \.category-photo-featured-desktop/);
  assert.doesNotMatch(css, /body\.route-categories \.category-photo-featured\s*\{/);
  assert.match(css, /category-showcase\.is-transitioning/);
  assert.match(css, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});

test("mobile Categories keeps the single 0e7d3e9-style hero and the original two-column card CSS", () => {
  assert.match(store, /showcaseItems = \[mostLiked \|\| items\[0\]\]/);
  assert.match(store, /Mobile markup and interaction are intentionally kept at the 0e7d3e9/);
  assert.match(swipeStyles, /body\.route-categories \.category-photo-featured \{[\s\S]*?height:clamp\(350px,92vw,420px\)/);
  assert.match(cardStyles, /html body\.route-categories main #menu #product-grid\.product-grid:not\(\.product-detail-grid\)[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(min-width:1024px\)\{[\s\S]*?body\.route-categories \.category-photo-featured-desktop/);
  assert.doesNotMatch(css, /body\.route-categories \.category-photo-featured\s*\{/);
  assert.match(css, /\.site-header \.header-profile-button\s*\{ display:none!important; \}/);
});

test("mobile product actions replace the floating dock only on the shared item page", () => {
  assert.match(page, /data-product-back/);
  assert.match(store, /data-product-back/);
  assert.match(css, /body\.route-product-detail \.mobile-dock\{transform:translateY\(120%\)/);
  assert.match(css, /product-detail-mobile-actions\{position:fixed/);
  assert.match(css, /gap:10px/);
  assert.match(css, /product-detail-mobile-like\.is-saved\{color:#f97316\}/);
  assert.match(css, /background:#32080d/);
});

test("shared header is a single-row responsive layout with desktop search, tablet toggle and a mobile cart-only header", () => {
  assert.match(index, /<a href="\/categories#footer-contact">Contacts<\/a>/);
  assert.match(index, /placeholder="Search menu\.\.\."/);
  assert.match(index, /data-clear-menu-search/);
  assert.match(css, /@media \(min-width:1024px\)[\s\S]*?flex-wrap:nowrap!important[\s\S]*?padding:0!important/);
  assert.match(css, /@media \(min-width:768px\) and \(max-width:1023px\)[\s\S]*?header-search-toggle[\s\S]*?display:grid!important/);
  assert.match(css, /@media \(max-width:767px\)[\s\S]*?header-profile-button[\s\S]*?display:none!important/);
  assert.match(css, /header-cart-count[\s\S]*?right:-8px/);
});

test("category pills and the catalogue search filter the real Supabase list and reset cleanly", () => {
  assert.match(store, /data-category-filter/);
  assert.match(store, /categoryFilterOverride = true/);
  assert.match(store, /fetchMenuPage\(0, menuSearch, false\)/);
  assert.match(store, /data-reset-filters/);
  assert.match(store, /data-clear-menu-search/);
  assert.match(index, /id="catalog-filter-description"/);
  assert.match(index, /id="catalog-count"/);
});

test("grid cards use full-card navigation while quick add and favourites stay separate", () => {
  assert.match(store, /const clickedCard = event\.target\.closest\("\[data-product-card\]"\)/);
  assert.match(store, /!cardControl/);
  assert.match(store, /const button = event\.target\.closest\("\[data-add-product\]"\)/);
  assert.match(store, /const favourite = event\.target\.closest\("\[data-favourite\]"\)/);
  assert.match(card, /RWF /);
  assert.match(cardStyles, /aspect-ratio:4\/3!important/);
  assert.match(cardStyles, /overflow-wrap:anywhere/);
});

test("header and footer share a white edge-to-edge surface with no trailing page gap", () => {
  assert.match(css, /\.site-header \{[\s\S]*?background:rgba\(255,255,255,\.97\)!important/);
  assert.match(css, /\.site-footer \{[\s\S]*?background:#fff!important/);
  assert.match(css, /@media\(min-width:1024px\)[\s\S]*?\.site-header \.header-inner\{[\s\S]*?width:100%!important[\s\S]*?padding:10px 0!important/);
  assert.match(css, /body\{min-height:100vh;display:flex;flex-direction:column;padding-bottom:0!important\}/);
  assert.match(css, /body>main\{flex:1 0 auto/);
  assert.match(css, /body>\.site-footer\{[^}]*margin:0!important;[^}]*padding:0!important/);
  assert.match(css, /site-footer \.footer-bottom\{[^}]*padding-bottom:0!important/);
});

test("mobile and desktop cart count badges sit outside the cart circle and update from both cart scripts", () => {
  assert.match(css, /header-cart-count\{position:absolute!important;top:-8px!important;right:-8px!important/);
  assert.match(css, /background:#e11d48!important/);
  assert.match(store, /headerCartCount\.textContent/);
  assert.match(cart, /#mobile-cart-count,#header-cart-count/);
});

test("first-paint loader uses exact gradient, dot palette, minimum duration and reduced motion", () => {
  assert.ok(index.indexOf("id=\"steptown-loader\"") < index.indexOf("<header"));
  assert.match(index, /linear-gradient\(180deg,#1a0508 0%,#32080d 55%,#4a0d14 100%\)/);
  assert.match(index, /font:800 40px\/1 Inter/);
  assert.match(index, /background:#f97316/);
  assert.match(index, /background:#fde68a/);
  assert.match(index, /background:#fb7185/);
  assert.match(index, /animation-delay:\.15s/);
  assert.match(index, /prefers-reduced-motion:reduce/);
  assert.match(loader, /const minimumVisibleMs = 600/);
  assert.match(loader, /const fadeMs = 300/);
});

test("global footer has all required Steptown details and the exact 2026 copyright", () => {
  assert.match(index, /<strong>steptown<\/strong>/);
  assert.match(index, /Food that brings people together\.<br>Moments made to be remembered\./);
  assert.match(index, /EXPLORE/);
  assert.match(index, /All categories/);
  assert.match(index, /About steptown/);
  assert.match(index, /Contact &amp; enquiries|Contact & enquiries/);
  assert.match(index, /FIND US \/ TALK TO US/);
  assert.match(index, /Runda, Rwanda/);
  assert.match(index, /WhatsApp \+250 793 607 387/);
  assert.match(index, /© 2026 steptown\. All rights reserved\./);
  assert.match(index, /Made with care in Rwanda\./);
  assert.match(index, /Back to top/);
});

test("product and saved-cart checkout retain guest-capable existing order submission flow", () => {
  assert.match(index, /id="cart-checkout-start"/);
  assert.match(cart, /checkoutOpen = true/);
  assert.match(cart, /form\.hidden = savedItems\.length === 0 \|\| !checkoutOpen/);
  assert.match(cart, /apiFetch\("\/api\/orders"/);
  assert.match(cart, /prefillSignedInCustomer\(form\)/);
  assert.match(order, /apiFetch\("\/api\/orders"/);
  assert.match(order, /prefillSignedInCustomer/);
  assert.match(server, /submit-store-order/);
});
