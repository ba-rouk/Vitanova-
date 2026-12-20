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

test("shared item page keeps gallery, description, pricing, ratings and category discovery", () => {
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
  assert.match(page, /product-related-grid/);
  assert.match(page, /product-explore-grid/);
  assert.match(page, /Explore more/);
  assert.doesNotMatch(page, /product-detail-mobile-actions/);
  assert.ok(store.includes("/api/catalog/ratings?product_id="));
  assert.ok(store.includes('apiFetch("/api/catalog/rating"'));
  assert.ok(store.includes("No ratings yet"));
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
  assert.ok(consistencyCss.includes("body.route-product-detail .mobile-dock"));
  assert.ok(consistencyCss.includes("body.route-product-detail .product-detail-mobile-actions { display:none!important; }"));
  assert.ok(consistencyCss.includes("body.route-product-detail .product-purchase-rail { display:flex!important;"));
  assert.ok(consistencyCss.includes("width:52px!important"));
  assert.ok(consistencyCss.includes("border-radius:50%!important"));
});

test("mobile storefront layout uses one four-icon dock, compact featured details and equal two-column gutters", () => {
  const dockStart = index.indexOf('<nav class="mobile-dock"');
  const dockEnd = index.indexOf("</nav>", dockStart);
  const dock = dockStart >= 0 && dockEnd >= 0 ? index.slice(dockStart, dockEnd + 6) : "";
  assert.equal((dock.match(/data-dock-route="home"|data-dock-route="categories"|data-dock-route="cart"|data-open-search/g) || []).length, 4);
  assert.doesNotMatch(dock, /data-dock-route="profile"/);
  assert.ok(main.includes("storefront-consistency.css"));
  assert.ok(consistencyCss.includes("grid-template-columns:repeat(2,minmax(0,1fr))!important"));
  assert.ok(consistencyCss.includes("grid-template-columns:minmax(0,1fr) 92px!important"));
  const heroMarkup = store.slice(store.indexOf("function heroDetailsMarkup"), store.indexOf("function heroBadge"));
  assert.ok(heroMarkup.indexOf("category-featured-description") < heroMarkup.indexOf("category-featured-price"));
  assert.ok(heroMarkup.indexOf("category-featured-price") < heroMarkup.indexOf("category-featured-add"));
  assert.ok(consistencyCss.includes("body.route-categories .category-featured-tags { display:none!important; }"));
  assert.ok(consistencyCss.includes("padding:9px 10px!important"));
});

test("desktop shared header, no Home landing, and 70/30 product detail discovery grids are consistent", () => {
  assert.ok(consistencyCss.includes("@media (min-width:1024px)"));
  assert.ok(consistencyCss.includes(".site-header .desktop-primary-nav {"));
  assert.ok(consistencyCss.includes(".site-header .desktop-primary-nav .route-search-mount"));
  assert.ok(consistencyCss.includes(".swipe-home,.hero { display:none!important; }"));
  assert.ok(consistencyCss.includes("grid-template-columns:minmax(0,7fr) minmax(270px,3fr)!important"));
  assert.ok(page.includes("product-related-grid"));
  assert.ok(page.includes("product-explore-grid"));
  assert.ok(page.includes("Explore more"));
  assert.ok(store.includes("exploreProducts"));
  assert.ok(store.includes('fetch("/api/catalog?limit=36&offset=0"'));
  assert.ok(store.includes("const [relatedResponse, exploreResponse]"));
  assert.ok(store.includes("const uniqueProducts = new Map()"));
  assert.ok(consistencyCss.includes("grid-template-columns:repeat(4,minmax(0,1fr))!important"));
});
