import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

const [index, main, swipe, swipeStyles, store, staff, card, order, cart, server, manifest, staffHtml, siteScript, productCards, redesignCss] = await Promise.all([
  read("index.html"),
  read("src/main.js"),
  read("src/swipe-home.js"),
  read("src/swipe-home.css"),
  read("src/store.js"),
  read("src/staff-workspace.js"),
  read("src/product-card.js"),
  read("src/order-page.js"),
  read("src/cart-page.js"),
  read("server.js"),
  read("manifest.json"),
  read("staff.html"),
  read("script.js"),
  read("src/product-cards.css"),
  read("src/category-redesign.css")
]);

test("public navigation has four mobile controls and keeps Profile in the desktop header", () => {
  const dock = index.match(/<nav class="mobile-dock"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.match(dock, /data-dock-route="home"/);
  assert.match(dock, /data-dock-route="categories"/);
  assert.match(dock, /data-dock-route="cart"/);
  assert.match(dock, /data-open-search/);
  assert.doesNotMatch(dock, /data-dock-route="profile"/);
  assert.match(index, /class="header-profile-button"/);
  assert.doesNotMatch(dock, /gallery/i);
  assert.doesNotMatch(index, /misma-widget\.js/i);
  assert.doesNotMatch(index, /class="gallery-section"/);
});

test("swipe discovery is wired into the main app and supports pass, match, cart and order actions", () => {
  assert.match(main, /import "\.\/swipe-home\.js"/);
  assert.match(main, /import "\.\/swipe-home\.css"/);
  assert.match(index, /id="swipe-deck"/);
  assert.match(swipe, /removeTopProduct\("pass"\)/);
  assert.match(swipe, /removeTopProduct\("like"\)/);
  assert.match(swipe, /addProductToCart\(activeProduct\)/);
  assert.match(swipe, /orderProduct\(activeProduct\)/);
  assert.match(swipeStyles, /\.swipe-card-leave-left/);
  assert.match(swipeStyles, /\.swipe-card-leave-right/);
});

test("category pills and the product search are styled for the light marketplace", () => {
  assert.match(store, /class="thumb-pill/);
  assert.match(store, /renderCategoryFilters\(\);/);
  assert.match(index, /id="quick-search-panel"/);
  assert.match(swipeStyles, /body\.route-categories \.thumb-pill/);
  assert.match(swipeStyles, /body\.route-categories \.product-card/);
});

test("product detail, cart and order pages display staff-managed product highlights", () => {
  for (const source of [card, order, cart, swipe]) {
    assert.match(source, /description_1/);
    assert.match(source, /description_2/);
    assert.match(source, /description_3/);
  }
  assert.match(server, /description_1,description_2,description_3/);
  assert.match(server, /description_3\.ilike/);
});

test("staff product editor saves title, image uploads and three bounded highlights", () => {
  assert.match(staff, /Product title<input name="name"/);
  assert.match(staff, /name="images" type="file"/);
  assert.match(staff, /name="description_1" maxlength="120"/);
  assert.match(staff, /name="description_2" maxlength="120"/);
  assert.match(staff, /name="description_3" maxlength="120"/);
  assert.match(staff, /description_3: String\(fields\.get\("description_3"\)/);
});

test("product detail routes receive the light marketplace layout", () => {
  assert.match(store, /const productDetailRoute = pathname\.startsWith\("\/product\/"\)/);
  assert.match(swipeStyles, /body\.route-product-detail/);
  assert.match(swipeStyles, /body\.route-product-detail \.product-card/);
});


test("Home swipe feed only loads products explicitly featured by staff", () => {
  assert.match(swipe, /featured=true/);
  assert.match(server, /homeFeatured:Boolean\(options\.homeFeatured\)/);
  assert.match(server, /is_home_featured/);
  assert.match(staff, /name="is_home_featured"/);
  assert.match(staff, /is_home_featured: fields\.has\("is_home_featured"\)/);
});

test("category marketplace renders one taller featured product with details and a two-column grid", () => {
  assert.match(store, /category-photo-featured/);
  assert.doesNotMatch(store, /category-photo-pair/);
  assert.match(store, /category-featured-info/);
  assert.match(store, /rankShowcaseProducts/);
  assert.match(store, /\.slice\(0,5\)/);
  assert.match(store, /data-category-hero-image/);
  assert.match(store, /category-featured-price/);
  assert.match(swipeStyles, /category-photo-featured/);
  assert.match(swipeStyles, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("mobile navigation is inset and uses a frosted glass pill", () => {
  assert.match(swipeStyles, /backdrop-filter:blur\(26px\) saturate\(175%\)/);
  assert.match(swipeStyles, /width:min\(460px,calc\(100vw - 32px\)\)/);
  assert.match(swipeStyles, /translateX\(-50%\)/);
});

test("public and staff branding is steptown", () => {
  assert.match(index, /steptown/);
  assert.match(manifest, /"name": "steptown"/);
  assert.match(staffHtml, /steptown staff workspace/i);
  assert.doesNotMatch(index.replace(/https:\/\/vitanova-1hfh\.onrender\.com/g, ""), /Vitanova/i);
  assert.match(index, /og:image.*step-town-logo\.png/);
});


test("Steptown Home uses the category dropdown and renders the three-card phone stack", () => {
  assert.match(index, /id="swipe-category-toggle"/);
  assert.match(index, /id="swipe-category-label">All<\/span>/);
  assert.match(index, /data-home-category="All"/);
  assert.match(index, /data-home-category="Barbeque"/);
  assert.match(index, /data-home-category="Cake"/);
  assert.match(index, /data-home-category="Catering"/);
  assert.match(swipe, /const CATEGORIES = \["All", "Barbeque", "Cake", "Catering"\]/);
  assert.match(swipe, /let activeCategory = "All"/);
  assert.match(swipe, /visibleHomeProducts\.slice\(0, 3\)/);
  assert.match(swipe, /swipe-card--layer-/);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-card--layer-2/);
  assert.match(swipe, /ArrowLeft/);
  assert.match(swipe, /ArrowRight/);
});

test("right swipe opens the product sheet with persistent like, buy and add-to-cart actions", () => {
  assert.match(swipe, /swipe-product-overlay/);
  assert.match(swipe, /data-detail-like/);
  assert.match(swipe, /data-detail-buy/);
  assert.match(swipe, /data-detail-add/);
  assert.match(swipe, /writeFavouriteIds/);
  assert.match(swipe, /addCartItem/);
  assert.match(swipe, /orderProduct\(activeProduct\)/);
});

test("product sheet displays category-related items and honest delivery/rating metadata", () => {
  assert.match(swipe, /loadRelatedProducts/);
  assert.match(swipe, /More in /);
  assert.match(swipe, /Confirm on order/);
  assert.match(swipe, /No ratings yet/);
  assert.match(swipe, /data-user-rating/);
  assert.match(swipe, /swipe-related-row/);
  assert.match(swipe, /swipe-product-actions/);
});;;

test("Home dropdown filters the staff-featured product set without replacing the real category pages", () => {
  assert.match(swipe, /featured=true/);
  assert.match(swipe, /function categoryMatches/);
  assert.match(swipe, /activeCategory = CATEGORIES\.includes/);
  assert.match(swipeStyles, /swipe-category-menu/);
  assert.match(swipeStyles, /translateY\(102%\)/);
});


test("Home quick navigation uses visible labels and a translucent white-glass dock", () => {
  const dockStart = index.indexOf('<nav class="mobile-dock"');
  const dockEnd = index.indexOf("</nav>", dockStart);
  const dock = dockStart >= 0 && dockEnd >= 0 ? index.slice(dockStart, dockEnd + 6) : "";
  for (const [label, ariaLabel] of [
    ["Home", "Home"],
    ["Menu", "Menu"],
    ["Cart", "Open cart"],
    ["Search", "Search products"]
  ]) {
    assert.ok(dock.includes("<small>" + label + "</small>"), "missing visible dock label: " + label);
    assert.ok(dock.includes('aria-label="' + ariaLabel + '"'), "missing accessible label: " + ariaLabel);
  }
  assert.ok(swipeStyles.includes("body.route-swipe-home:not(.route-categories):not(.route-product-detail):not(.route-cart):not(.route-order):not(.route-customer-page) .mobile-dock {"));
  assert.ok(swipeStyles.includes("background:rgba(255,255,255,.23) !important"));
  assert.ok(swipeStyles.includes("border-radius:999px !important"));
  assert.ok(swipeStyles.includes("backdrop-filter:blur(28px) saturate(185%) brightness(1.04)"));
});;;

test("liked product detail offers a saved personal rating and rounded similar-product cards", () => {
  assert.match(swipe, /data-rate-product/);
  assert.match(swipe, /data-set-rating/);
  assert.match(swipe, /loadProductRatingSummary/);
  assert.match(swipe, /data-user-rating/);
  assert.match(swipe, /swipe-related-card/);
});;;;


test("Home food cards are vertically centered with raised backing cards and a readable lower vignette", () => {
  assert.ok(swipeStyles.includes("grid-template-rows:auto minmax(0,1fr) auto"));
  assert.ok(swipeStyles.includes("body.route-swipe-home .swipe-card--layer-1 { top:-18px; }"));
  assert.ok(swipeStyles.includes("body.route-swipe-home .swipe-card--layer-2 { top:-36px; }"));
  assert.ok(swipeStyles.includes("rgba(13,5,8,.91)"));
});


test("rating picker keeps the selection open until the user explicitly saves", () => {
  assert.match(swipe, /data-rating-picker/);
  assert.match(swipe, /data-set-rating/);
  assert.match(swipe, /data-save-rating/);
  assert.match(swipe, /activeRatingSelection = Number\(ratingChoice\.dataset\.setRating\)/);
  assert.match(swipe, /syncRatingPickerSelection\(activeRatingSelection\)/);
  assert.match(swipeStyles, /\.swipe-rating-stars/);
});

test("mobile dock has four visible labels and a translucent rounded glass surface", () => {
  const dock = index.match(/<nav class="mobile-dock"[\s\S]*?<\/nav>/)?.[0] || "";
  for (const label of ["Home","Menu","Cart","Search"]) {
    assert.match(dock, new RegExp("<small>" + label + "</small>"));
  }
  assert.doesNotMatch(dock, /<small>Profile<\\/small>/);
  assert.match(swipeStyles, /background:rgba\(255,255,255,\.22\) !important/);
  assert.match(swipeStyles, /border-radius:999px !important/);
});

test("home dropdown is aligned to the top-right and swipe cards reveal the next card layer", () => {
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-category-control \{[\s\S]*?margin-left:auto/);
  assert.match(swipeStyles, /width:min\(540px,calc\(100% \+ 24px\)\)/);
  assert.ok(swipeStyles.includes("transform:translateY(-22px) scale(.96)"));
  assert.ok(swipeStyles.includes("transform:translateY(-39px) scale(.92)"));
  assert.ok(swipeStyles.includes("rgba(74,13,20,.48)"));
});


test("Home card stack is wider with burgundy shadows and the category control stays at the top-right", () => {
  assert.match(swipeStyles, /width:min\(560px,calc\(100% \+ 42px\)\)/);
  assert.match(swipeStyles, /rgba\(74,13,20,\.58\)/);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-category-control \{ margin-left:auto; \}/);
  assert.match(swipeStyles, /top:-47px/);
});

test("Categories, Profile/Favourites, Cart and Order share Home typography and icon strokes", () => {
  for (const route of ["route-categories","route-customer-page","route-cart","route-order"]) {
    assert.ok(swipeStyles.includes("body." + route), "missing route styling for " + route);
  }
  assert.match(swipeStyles, /stroke-width:1\.9/);
  assert.match(swipeStyles, /font:650 10px\/1\.08 Inter,system-ui,sans-serif/);
});

test("rating picker requires an explicit star selection and save action", () => {
  assert.match(swipe, /data-rating-picker/);
  assert.match(swipe, /data-set-rating/);
  assert.match(swipe, /data-save-rating/);
  assert.ok(swipe.includes('apiFetch("/api/catalog/rating"'));
  assert.ok(swipe.includes("applyProductRatingSummary(payload)"));
});;


test("Home swipe cards stay centered with progressively narrower backing images", () => {
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-deck\s*\{[^}]*width:min\(560px,calc\(100vw - 32px\)\)/s);
  const layerRules = [...swipeStyles.matchAll(/body\.route-swipe-home \.swipe-card--layer-[12]\s*\{[^}]*\}/gs)].map(([rule]) => rule);
  const lastRule = layer => layerRules.filter(value => value.includes("swipe-card--" + layer)).at(-1) || "";
  assert.match(lastRule("layer-1"), /width:93% !important/);
  assert.match(lastRule("layer-2"), /width:86% !important/);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-card\s*\{[\s\S]*?left:50% !important/);
  for (const layer of ["layer-1", "layer-2"]) {
    assert.match(lastRule(layer), /translateX\(-50%\)/);
  }
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-dish-tags\s*\{[^}]*grid-auto-flow:column/);
  assert.match(swipeStyles, /white-space:nowrap/);
});

test("Home filter stays top-right and the swipe hint remains below the raised image stack", () => {
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-home-tools\s*\{[^}]*position:absolute;[^}]*right:0/s);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-deck\s*\{[^}]*transform:translateY\(-20px\)/s);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-home-hint\s*\{[^}]*transform:none !important/s);
  assert.match(swipeStyles, /background:rgba\(255,255,255,\.22\) !important/);
  assert.match(swipeStyles, /border-radius:999px !important/);
});


test("Floating navigation has no enclosing bar and only the active destination expands", () => {
  assert.match(swipeStyles, /\.mobile-dock\s*\{[\s\S]*?background:transparent !important;[\s\S]*?box-shadow:none !important;/);
  assert.match(swipeStyles, /\.mobile-dock > a,[\s\S]*?border-radius:50% !important/);
  assert.match(swipeStyles, /\.mobile-dock > \.dock-active\s*\{[\s\S]*?border-radius:999px !important/);
  assert.match(swipeStyles, /\.mobile-dock > \.dock-active small\s*\{[\s\S]*?display:inline !important/);
});

test("Categories header uses the Steptown mark and wordmark without the search control or intro copy", () => {
  assert.match(index, /<a class="brand" href="\/" aria-label="steptown home">/);
  assert.match(index, /src="\/step-town-logo\.png"/);
  assert.doesNotMatch(index, /<h1>Explore all categories<\/h1>/);
  assert.doesNotMatch(index, /Find something delicious for your table, celebration or event\./);
  assert.match(swipeStyles, /body\.route-categories \.brand\s*\{[\s\S]*?display:flex !important/);
  assert.match(swipeStyles, /body\.route-categories \.header-search-toggle\s*\{ display:none !important; \}/);
});

test("Categories feature the saved favourite with a real quick-add, price and responsive hero card", () => {
  assert.match(store, /MOST-LIKED PICK/);
  assert.match(store, /category-featured-info/);
  assert.match(store, /category-featured-price/);
  assert.match(store, /data-category-featured-favourite/);
  assert.match(store, /data-category-featured-add/);
  assert.match(store, /addProduct\(id\)/);
  assert.match(store, /headerCartCount/);
  assert.match(store, /headerCartButton/);
  assert.match(store, /featuredCategoryProductId/);
  assert.match(store, /categoryShowcase\.addEventListener\("click"/);
  assert.match(swipeStyles, /body\.route-categories \.category-photo-featured\s*\{[\s\S]*?aspect-ratio:4 \/ 3\.6/);
});

test("Categories header and floating controls follow the new responsive layout", () => {
  assert.match(index, /id="catalog-filter-description"/);
  assert.match(index, /data-clear-menu-search/);
  assert.match(index, /Contacts<\/a>/);
  assert.match(store, /routeSearchMount\.append\(routeSearch\)/);
  assert.match(store, /data-reset-filters/);
  assert.match(store, /setShowcasePause\("visibility",true\)/);
});

test("Categories products use two portrait columns with readable descriptions below each image", () => {
  assert.match(swipeStyles, /body\.route-categories \.product-grid\s*\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\) !important/);
  assert.match(swipeStyles, /body\.route-categories \.product-grid \.product-card\s*\{[\s\S]*?flex-direction:column/);
  assert.match(swipeStyles, /body\.route-categories \.product-grid \.product-description\s*\{[\s\S]*?display:block/);
  assert.match(card, /product-description/);
});


test("swipe left and right use 85px commit threshold, parallax promotion and 320ms spring exits", () => {
  assert.match(swipe, /SWIPE_THRESHOLD = 85/);
  assert.match(swipe, /SWIPE_EXIT_MS = SWIPE_REDUCED_MOTION \? 0 : 320/);
  assert.match(swipe, /current\.horizontal && current\.dx >= SWIPE_THRESHOLD\) \{[\s\S]*?removeTopProduct\("like"\)/);
  assert.match(swipe, /current\.horizontal && current\.dx <= -SWIPE_THRESHOLD\) \{[\s\S]*?removeTopProduct\("pass"\)/);
  assert.match(swipe, /setStackProgress\(progress\)/);
  assert.match(swipe, /93 \+ 7 \* progress/);
  assert.match(swipe, /86 \+ 7 \* progress/);
  assert.match(swipe, /const feedbackOpacity = Math\.max\(0, Math\.min\(1, \(absoluteDelta - 30\) \/ 80\)\)/);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-card--top\.swipe-card-leave-left\s*\{[\s\S]*?translate3d\(calc\(-50% - 420px\),0,0\) rotate\(-22deg\)/);
  assert.match(swipeStyles, /body\.route-swipe-home \.swipe-card--top\.swipe-card-leave-right\s*\{[\s\S]*?translate3d\(calc\(-50% \+ 420px\),0,0\) rotate\(22deg\)/);
  assert.match(swipeStyles, /transform \.32s cubic-bezier\(\.22,1,\.36,1\)/);
});

test("floating navigation matches the reference active-pill sizing, spacing and transparent wrapper", () => {
  assert.match(swipeStyles, /gap:12px !important/);
  assert.match(swipeStyles, /flex:0 0 48px !important/);
  assert.match(swipeStyles, /width:48px !important/);
  assert.match(swipeStyles, /flex:0 0 112px !important/);
  assert.match(swipeStyles, /width:112px !important/);
  assert.match(swipeStyles, /background:transparent !important/);
  assert.match(swipeStyles, /box-shadow:none !important/);
  assert.match(swipeStyles, /max-width:76px !important/);
  assert.match(swipeStyles, /background:rgba\(72,73,84,\.88\) !important/);
});

test("dock links navigate immediately and the destination marks its active item after load", () => {
  assert.doesNotMatch(siteScript, /window\.setTimeout\(\(\) => window\.location\.assign\(link\.href\), 260\)/);
  assert.doesNotMatch(siteScript, /link\.addEventListener\("click", \(event\) => \{[\s\S]*?event\.preventDefault\(\)/);
  assert.match(siteScript, /link\.classList\.toggle\("dock-active", active\)/);
  assert.match(swipe, /setDockActive\("search"\)/);
  assert.match(swipe, /setDockActive\(dockRouteForPath\(\)\)/);
});

test("Keep swiping is centered below the raised deck with clear separation", () => {
  const finalLayout = swipeStyles.slice(swipeStyles.lastIndexOf("Keep the swipe hint centered in the gap"));
  assert.ok(finalLayout.includes("grid-template-rows:48px minmax(0,1fr) 108px !important;"));
  assert.ok(finalLayout.includes("grid-row:3 !important;"));
  assert.ok(finalLayout.includes("align-self:center !important;"));
  assert.ok(finalLayout.includes("margin:0 auto !important;"));
});;;


test("Categories header is sticky with steptown branding and a live shopping-bag badge", () => {
  assert.match(index, /id="headerCartBtn" href="\/cart"/);
  assert.match(index, /id="header-cart-count"/);
  assert.match(index, /src="\/step-town-logo\.png"/);
  assert.match(store, /headerCartCount\.textContent/);
  assert.match(store, /headerCartCount\.hidden/);
  assert.match(swipeStyles, /body\.route-categories \.site-header\s*\{[\s\S]*?position:sticky/);
  assert.match(swipeStyles, /body\.route-categories \.header-search-toggle,[\s\S]*?display:none !important/);
});

test("All storefront routes use independent glass navigation icons with no backing tray", () => {
  assert.match(index, /<small>Menu<\/small>/);
  assert.match(swipeStyles, /body\.route-categories \.mobile-dock,[\s\S]*?background:transparent !important;[\s\S]*?box-shadow:none !important/);
  assert.match(swipeStyles, /body\.route-categories \.mobile-dock > a,[\s\S]*?border-radius:50% !important/);
  assert.match(swipeStyles, /body\.route-categories \.mobile-dock > \.dock-active\s*\{[\s\S]*?min-width:112px !important/);
  assert.match(swipeStyles, /body\.route-categories \.mobile-dock > \.dock-active \.dock-icon \{ color:#059669 !important; \}/);
});

test("Home discovery follows the reference header, 36px deck clearance and centered Keep swiping rhythm", () => {
  assert.ok(swipeStyles.includes("padding:calc(28px + env(safe-area-inset-top,0px)) 20px calc(90px + env(safe-area-inset-bottom,0px)) !important;"));
  assert.ok(swipeStyles.includes("height:calc(clamp(340px,46vh,410px) + 36px) !important;"));
  assert.ok(swipeStyles.includes("top:36px !important;"));
  assert.ok(swipeStyles.includes("top:18px !important;"));
  assert.ok(swipeStyles.includes("top:0 !important;"));
  assert.ok(swipeStyles.includes("grid-template-rows:48px minmax(0,1fr) 108px !important;"));
});;;


test("Home gesture continues tracking the pointer while returning toward the card center", () => {
  assert.match(swipe, /if \(gesture\.horizontal \|\| \(Math\.abs\(gesture\.dx\) > 10/);
  assert.match(swipe, /const resetStackProgress = \(\) =>/);
  assert.match(swipe, /const resetCardDrag = card =>/);
  assert.match(swipe, /deck\.addEventListener\("pointercancel", \(\) => finish\(true\)\)/);
});


test("Profile and Cart use the same circular bakery logo and lowercase Steptown wordmark as Categories", () => {
  assert.ok(swipeStyles.includes("body.route-cart .brand-logo,"));
  assert.ok(swipeStyles.includes("body.route-customer-page .brand-copy strong"));
  assert.ok(swipeStyles.includes("font:800 23px/1 Inter,system-ui,sans-serif"));
  assert.ok(swipeStyles.includes("border-radius:50%"));
});

test("Categories product cards stay in a compact two-column grid at mobile widths", () => {
  assert.ok(swipeStyles.includes("body.route-categories .product-grid {"));
  assert.ok(swipeStyles.includes("grid-template-columns:repeat(2,minmax(0,1fr)) !important"));
  assert.ok(swipeStyles.includes("body.route-categories .product-grid > .product-card {"));
  assert.ok(swipeStyles.includes("width:100% !important"));
  assert.ok(swipeStyles.includes("body.route-categories .product-grid > .product-card .product-description"));
});

test("Home discovery stays within one viewport and separates the deck from Keep swiping", () => {
  assert.ok(swipeStyles.includes("body.route-swipe-home {"));
  assert.ok(swipeStyles.includes("height:100dvh !important"));
  assert.ok(swipeStyles.includes("body.route-swipe-home main {"));
  assert.ok(swipeStyles.includes("body.route-swipe-home .swipe-deck {"));
  assert.ok(swipeStyles.includes("margin-top:42px !important"));
  assert.ok(swipeStyles.includes("body.route-swipe-home .swipe-home-hint {"));
  assert.ok(swipeStyles.includes("margin:38px auto 0 !important"));
});


test("Categories does not run the legacy scroll-reveal animation on navigation", () => {
  assert.ok(siteScript.includes('const isCategoryStorefront = window.location.pathname === "/categories"'));
  assert.ok(siteScript.includes('if (!isCategoryStorefront && "IntersectionObserver" in window'));
});

test("Cart, Order, Confirmation and Login/Profile use the light Categories design and shared brand header", () => {
  for (const route of ["route-cart","route-order","route-confirmation","route-customer-page"]) {
    assert.ok(swipeStyles.includes("body." + route + " .site-header"));
    assert.ok(swipeStyles.includes("body." + route + " .brand-logo"));
    assert.ok(swipeStyles.includes("body." + route + " .brand-copy strong"));
  }
  assert.ok(swipeStyles.includes("background:#f4f5f6 !important"));
  assert.ok(swipeStyles.includes("background:#fff !important"));
  assert.ok(swipeStyles.includes("color:#059669 !important"));
});

test("Categories fills the viewport width and keeps its filter pills in one horizontal row", () => {
  assert.ok(swipeStyles.includes("body.route-categories #menu.storefront"));
  assert.ok(swipeStyles.includes("width:100% !important"));
  assert.ok(swipeStyles.includes("body.route-categories .storefront > .page-shell"));
  assert.ok(swipeStyles.includes("body.route-categories .category-filter-row"));
  assert.ok(swipeStyles.includes("flex-wrap:nowrap !important"));
  assert.ok(swipeStyles.includes("overflow-x:auto !important"));
});


test("mobile Categories overrides the shared one-column rule with two compact product columns", () => {
  const targetSelector = "html body.route-categories main #menu #product-grid.product-grid:not(.product-detail-grid) {";
  const targetedRule = productCards.lastIndexOf(targetSelector);
  const sharedRule = productCards.lastIndexOf("html body main #menu #product-grid.product-grid");
  assert.ok(targetedRule > sharedRule, "the route-specific two-column rule must come after the shared mobile rule");
  const gridRuleEnd = productCards.indexOf("}", targetedRule);
  const gridRule = productCards.slice(targetedRule, gridRuleEnd + 1);
  assert.match(gridRule, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\) !important/);
  const cardSelector = "html body.route-categories main #menu #product-grid.product-grid:not(.product-detail-grid) > .product-card:not(.product-card-detail) {";
  const cardRuleStart = productCards.lastIndexOf(cardSelector);
  const cardRuleEnd = productCards.indexOf("}", cardRuleStart);
  assert.match(productCards.slice(cardRuleStart, cardRuleEnd + 1), /grid-column:auto !important/);
});
test("Home swipe deck is centered in the remaining viewport and the hint sits below it", () => {
  const finalLayout = swipeStyles.slice(swipeStyles.lastIndexOf("Final phone layout corrections"));
  assert.match(finalLayout, /grid-template-rows:48px minmax\(0,1fr\) auto/);
  assert.match(finalLayout, /\.swipe-deck\s*\{[\s\S]*?grid-row:2;[\s\S]*?align-self:center;[\s\S]*?margin:0 auto !important/);
  assert.match(finalLayout, /\.swipe-home-hint\s*\{[\s\S]*?grid-row:3;[\s\S]*?margin:20px auto 0 !important/);
});

test("legacy dark pseudo-element behind floating navigation is removed on storefront routes", () => {
  const finalLayout = swipeStyles.slice(swipeStyles.lastIndexOf("Final phone layout corrections"));
  assert.match(finalLayout, /\.mobile-dock::after[\s\S]*?display:none !important;[\s\S]*?content:none !important/);
  assert.match(finalLayout, /body\.route-swipe-home \.mobile-dock > a,[\s\S]*?background:rgba\(255,255,255,\.28\) !important/);
});
