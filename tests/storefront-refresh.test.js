import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [
  index, store, card, page, css, main, loader, server, desktopSearch,
  cart, order, swipe, swipeStyles, cardStyles, redesignCss, consistencyCss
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
  read("src/product-cards.css"),
  read("src/category-redesign.css"),
  read("src/storefront-consistency.css")
]);

test("desktop entry and brand links open Categories, with the requested navigation", () => {
  assert.match(store, /pathname === "\/" && window\.matchMedia\("\(min-width: 1024px\)"\)\.matches/);
  assert.match(index, /class="brand" href="\/"/);
  assert.match(index, /data-site-route="categories"/);
  assert.match(index, /href="\/categories#footer-about">About<\/a>/);
  assert.match(index, /href="\/categories#footer-contact">Contacts<\/a>/);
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

test("desktop and mobile Categories share a five-item preloaded crossfade carousel", () => {
  assert.match(store, /function rankShowcaseProducts/);
  assert.match(store, /\.slice\(0,5\)/);
  assert.match(store, /data-category-hero-image/);
  assert.match(store, /transitionShowcase\(showcaseIndex \+ direction, manual\)/);
  assert.match(store, /window\.setTimeout\(\(\) => \{[\s\S]*?navigateShowcase\(1, false\)/);
  assert.match(store, /preloadShowcaseImage\(product\)/);
  assert.match(store, /categoryShowcase\.addEventListener\("mouseenter"/);
  assert.match(store, /categoryShowcase\.addEventListener\("focusin"/);
  assert.match(store, /categoryShowcase\.addEventListener\("pointerdown"/);
  assert.match(store, /document\.addEventListener\("visibilitychange"/);
  assert.match(redesignCss, /height:395px!important/);
  assert.match(redesignCss, /height:370px!important/);
  assert.match(redesignCss, /height:340px!important/);
  assert.match(redesignCss, /opacity 900ms cubic-bezier\(\.22,1,\.36,1\)/);
  assert.match(redesignCss, /category-hero-progress 6000ms linear/);
  assert.match(redesignCss, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});
 
test("Categories mobile now uses the same hero, category pills and compact two-column catalogue", () => {
  assert.match(store, /renderCategoryPhotoShowcase\(visibleProducts\(\)\)/);
  assert.match(store, /function renderCategoryFilters/);
  assert.match(store, /One live catalogue search drives the hero and the grid/);
  assert.match(redesignCss, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(redesignCss, /aspect-ratio:4\/3!important/);
  assert.match(redesignCss, /overflow-wrap:normal!important;word-break:normal!important/);
  assert.match(redesignCss, /body\.route-categories \.mobile-dock>button\[data-open-search\]/);
  assert.match(redesignCss, /body\.route-categories \.mobile-dock>a\[data-dock-route="profile"\]\{display:none!important/);
  assert.match(redesignCss, /@media\(max-width:767px\)[\s\S]*?\.site-header \.header-profile-button,[\s\S]*?display:none!important/);
});

test("Categories header, four floating mobile icons, and price wrapping stay within their breakpoints", () => {
  assert.match(index, /data-site-route="categories"[\s\S]*?>Categories<\/a>[\s\S]*?>About<\/a>[\s\S]*?>Contacts<\/a>[\s\S]*?class="route-search-mount"/);
  assert.match(index, /class="header-search-toggle"[\s\S]*?data-open-search/);
  const dock = index.match(/<nav class="mobile-dock"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.equal((dock.match(/data-dock-route="home"|data-dock-route="categories"|data-dock-route="cart"|data-open-search/g) || []).length, 4);
  assert.match(redesignCss, /body\.route-categories \.mobile-dock > \.dock-active\{[^}]*width:52px!important/);
  assert.match(redesignCss, /body\.route-categories \.mobile-dock > \.dock-active small\{display:none!important/);
  assert.match(redesignCss, /body\.route-categories \.mobile-dock>a\[data-dock-route="profile"\]\{display:none!important/);
  assert.match(redesignCss, /@media\(min-width:1024px\)[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
  assert.match(redesignCss, /body\.route-categories \.category-featured-info\{[^}]*grid-template-columns:minmax\(0,1fr\) 92px!important/);
  assert.match(redesignCss, /body\.route-categories \.category-featured-add\{width:92px!important/);
  assert.match(redesignCss, /product-price\{[^}]*overflow-wrap:normal!important;word-break:normal!important/);
  assert.match(redesignCss, /category-featured-price\{[^}]*overflow-wrap:normal!important/);
  assert.doesNotMatch(redesignCss, /product-price\{[^}]*overflow-wrap:anywhere!important/);
});
test("the four-icon mobile dock remains consistent on product details and all customer pages", () => {
  assert.match(page, /data-product-back/);
  assert.match(store, /data-product-back/);
  assert.doesNotMatch(page, /product-detail-mobile-actions/);
  assert.match(consistencyCss, /body\\.route-product-detail \\.mobile-dock/);
  assert.match(consistencyCss, /product-detail-mobile-actions\\{display:none!important/);
  assert.match(consistencyCss, /product-purchase-rail\\s*\\{/);
  assert.match(consistencyCss, /width:52px!important/);
  assert.match(consistencyCss, /border-radius:50%!important/);
});test("header and footer share a white edge-to-edge surface with no trailing page gap", () => {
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

test("mobile storefront layout uses one four-icon dock, compact featured details and equal two-column gutters", () => {
  const dock = index.match(/<nav class="mobile-dock"[\\s\\S]*?<\\/nav>/)?.[0] || "";
  assert.equal((dock.match(/data-dock-route="home"|data-dock-route="categories"|data-dock-route="cart"|data-open-search/g) || []).length, 4);
  assert.doesNotMatch(dock, /data-dock-route="profile"/);
  assert.match(main, /storefront-consistency\\.css/);
  assert.match(consistencyCss, /grid-template-columns:repeat\\(2,minmax\\(0,1fr\\)\\)!important/);
  assert.match(consistencyCss, /grid-template-columns:minmax\\(0,1fr\\) 92px!important/);
  assert.match(store, /category-featured-copy'[\\s\\S]*?category-featured-price/);
  assert.match(store, /category-featured-purchase hero-reveal'[\\s\\S]*?category-featured-add/);
  assert.match(consistencyCss, /category-featured-tags \\{ display:none!important/);
  assert.match(consistencyCss, /padding:9px 10px!important/);
});

test("desktop shared header, no Home landing, and 70/30 product detail discovery grids are consistent", () => {
  assert.match(consistencyCss, /@media\\s*\\(min-width:1024px\\)/);
  assert.match(consistencyCss, /desktop-primary-nav \\{/);
  assert.match(consistencyCss, /route-search-mount \\{/);
  assert.match(consistencyCss, /\\.swipe-home,[\\s\\S]*?\\.hero \\{ display:none!important/);
  assert.match(consistencyCss, /grid-template-columns:minmax\\(0,7fr\\) minmax\\(270px,3fr\\)/);
  assert.match(page, /product-related-grid/);
  assert.match(page, /product-explore-grid/);
  assert.match(page, /Explore more/);
  assert.match(store, /exploreProducts/);
  assert.match(consistencyCss, /grid-template-columns:repeat\\(4,minmax\\(0,1fr\\)\\)!important/);
});
