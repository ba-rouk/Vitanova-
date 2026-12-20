import { supabase, supabaseConfigured } from "./supabase.js";
import { apiFetch } from "./api.js";
import { renderProductCard } from "./product-card.js";
import { renderProductPage } from "./product-page.js";
import { normalizeCategoryLabel } from "./catalog-config.js";
import { bindProductGallery, showProductToast, flashCartButton } from "./product-gallery.js";
import { GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS } from "./cart-config.js";
import { addCartItem, cartItemCount, mergeCartItems, readCartStorage, writeCartStorage } from "./cart-state.js";
import { readFavouriteIds, writeFavouriteIds } from "./favourites-storage.js";

(() => {
  const categoryShowcase = document.querySelector("#category-showcase");
  const productGrid = document.querySelector("#product-grid");
  const catalogStatus = document.querySelector("#catalog-status");
  const catalogCount = document.querySelector("#catalog-count");
  const productHeading = document.querySelector("#product-heading");
  const categoryFilterRow = document.querySelector("#category-filter-row");
  const searchInput = document.querySelector("#menu-search");
  const initialSearch = new URLSearchParams(window.location.search).get("q") || "";
  if (searchInput && initialSearch) {
    searchInput.value = initialSearch;
    const clearButton = document.querySelector("[data-clear-menu-search]");
    if (clearButton) clearButton.hidden = false;
  }
  const mobileCartOpen = document.querySelector(".mobile-dock-cart");
  const cartCount = document.querySelector("#mobile-cart-count");
  const headerCartCount = document.querySelector("#header-cart-count");
  const headerCartButton = document.querySelector("#headerCartBtn");

  if (!categoryShowcase || !productGrid) return;

  let categories = [];
  let products = [];
  const pathname = decodeURIComponent(window.location.pathname.replace(/\/+$/, "") || "/");
  if (pathname === "/gallery") { window.location.replace("/categories"); return; }
  if (pathname === "/" && window.matchMedia("(min-width: 1024px)").matches) {
    window.location.replace("/categories");
    return;
  }
  const categoryRoute = pathname === "/categories" || pathname.startsWith("/categories/");
  const productDetailRoute = pathname.startsWith("/product/");
  if (productDetailRoute) document.body.classList.add("route-product-detail");
  const categorySlug = categoryRoute && pathname.startsWith("/categories/") ? pathname.split("/").filter(Boolean).at(-1) : "";
  const productSlugRoute = productDetailRoute ? pathname.split("/").filter(Boolean).at(-1) : "";
  if (pathname === "/cart" || pathname === "/order" || pathname === "/order/confirmation") return;
  let selectedCategory = "all";
  if (categoryRoute) document.body.classList.add("route-categories");
  const routeSearchMount = document.querySelector(".route-search-mount");
  const routeSearch = document.querySelector("#menu-search")?.closest(".menu-search");
  if (routeSearchMount && routeSearch && !routeSearchMount.contains(routeSearch)) routeSearchMount.append(routeSearch);
  let cart = loadCart();

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function safeImageUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(String(value), window.location.origin);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function money(value) {
    return new Intl.NumberFormat("en-RW", {
      style: "currency", currency: "RWF", maximumFractionDigits: 0
    }).format(Number(value));
  }

  function loadCart() {
    return readCartStorage(localStorage, GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS);
  }

  function saveCart() {
    const saved = writeCartStorage(localStorage, GUEST_CART_STORAGE_KEY, cart);
    if (!saved) console.warn("Guest cart could not be saved: browser storage is unavailable.");
    return saved;
  }

  let accountCartWrite = Promise.resolve();
  async function persistAccountCartOnly() {
    const snapshot = cart.map(item => ({ product_id: item.product_id, quantity: item.quantity }));
    accountCartWrite = accountCartWrite.catch(() => {}).then(async () => {
      const sessionResponse = await fetch("/api/session", { credentials: "same-origin" });
      const session = await sessionResponse.json().catch(() => ({}));
      if (!session.authenticated) return;
      await apiFetch("/api/profile/cart", { method: "PUT", body: { items: snapshot } });
    });
    try { await accountCartWrite; }
    catch (error) { console.warn("Account cart save deferred:", error.message); }
  }

  async function syncAccountCart() {
    try {
      const sessionResponse = await fetch("/api/session", {credentials:"same-origin"});
      const session = await sessionResponse.json().catch(() => ({}));
      if (!session.authenticated) return;
      const response = await fetch("/api/profile/cart", {credentials:"same-origin"});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) return;
      cart = mergeCartItems(data.items, cart);
      saveCart();
      // Serialize the initial sync with Add to Cart writes to avoid racing
      // overlapping full-cart snapshots against the server.
      await persistAccountCartOnly();
      renderCart();
    } catch (error) { console.warn("Cart account sync deferred:",error.message); }
  }

  function categoryName(categoryId, fallback = "") {
    const category = categories.find((item) => String(item.id) === String(categoryId));
    return category ? normalizeCategoryLabel(category.name) : normalizeCategoryLabel(fallback || "Steptown");
  }

  function categorySlugFor(category) {
    return String(category.slug || normalizeCategoryLabel(category.name) || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function renderCategories() {
    const allCard = '<a class="category-card category-card-all' + (selectedCategory === "all" ? " is-active" : "") + '" href="/categories"><span class="category-card-kicker">THE FULL MENU</span><strong>Everything</strong><span class="category-card-action">View all menu</span></a>';
    const cards = categories.map((category) => {
      const image = safeImageUrl(category.cover_image_url);
      return '<a class="category-card' + (selectedCategory === category.id ? " is-active" : "") + '" href="/categories/' + encodeURIComponent(categorySlugFor(category)) + '">' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy">' : "") +
        '<span class="category-card-overlay"></span><span class="category-card-copy"><span class="category-card-kicker">STEPTOWN MENU</span><strong>' + escapeHtml(normalizeCategoryLabel(category.name)) + '</strong><span class="category-card-action">Browse category</span></span></a>';
    }).join("");
    categoryShowcase.innerHTML = allCard + cards;
  }

  function positionCategorySections() {
    // The filter row stays above the featured carousel at every breakpoint.
  }

  function renderCategoryFilters() {
    if (!categoryFilterRow || !categoryRoute) return;
    const selected = String(selectedCategory);
    const all = '<button type="button" class="thumb-pill' + (selectedCategory === "all" ? " active" : "") +
      '" data-category-filter="all" aria-pressed="' + (selectedCategory === "all") + '">' +
      '<span class="thumb-pill-fallback" aria-hidden="true">✦</span><span>All</span></button>';
    const buttons = categories.map((category) => {
      const active = String(category.id) === selected;
      const image = safeImageUrl(category.cover_image_url);
      return '<button type="button" class="thumb-pill' + (active ? " active" : "") +
        '" data-category-filter="' + escapeHtml(category.id) + '" aria-pressed="' + active + '"' +
        ' title="Show ' + escapeHtml(normalizeCategoryLabel(category.name)) + ' items">' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy" decoding="async">' : '<span class="thumb-pill-fallback" aria-hidden="true">✦</span>') +
        '<span>' + escapeHtml(normalizeCategoryLabel(category.name)) + '</span></button>';
    }).join("");
    categoryFilterRow.innerHTML = all + buttons;
  }

  function visibleProducts() {
    const search = String(menuSearch || "").trim().toLowerCase();
    return products.filter((product) => {
      const inCategory = selectedCategory === "all" || product.category_id === selectedCategory;
      const text = [product.name, product.description, product.description_1, product.description_2, product.description_3, categoryName(product.category_id)].filter(Boolean).join(" ").toLowerCase();
      return inCategory && (!search || text.includes(search));
    });
  }

  function slugFor(product) {
    return String(product.slug || product.name || product.id).toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || product.id;
  }
  function savedFavourites() {
    return readFavouriteIds();
  }

  let showcaseItems = [];
  let showcaseIndex = 0;
  let showcaseTimer = null;
  let showcaseDeadline = 0;
  let showcaseRemaining = 6000;
  let showcaseTransitioning = false;
  let showcaseActiveLayer = "a";
  const showcasePauseReasons = new Set();
  const showcaseImagePromises = new Map();
  const SHOWCASE_INTERVAL = 6000;
  const showcaseReducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  function syncFeaturedProductCardVisibility() {
    productGrid?.querySelectorAll("[data-product-id]").forEach(card => { card.hidden = false; });
  }

  function showcaseImageFor(product) {
    const first = Array.isArray(product.images) ? product.images[0] : null;
    return safeImageUrl(product.image_url || product.image_urls?.[0] ||
      (typeof first === "string" ? first : first?.url));
  }

  function preloadShowcaseImage(source) {
    if (!source || typeof Image === "undefined") return Promise.resolve(false);
    if (showcaseImagePromises.has(source)) return showcaseImagePromises.get(source);
    const promise = new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = source;
      if (image.complete) resolve(image.naturalWidth > 0);
    });
    showcaseImagePromises.set(source, promise);
    return promise;
  }

  function sortShowcaseProducts(items) {
    const favourites = new Set(savedFavourites().map(String));
    return [...items].sort((a, b) => {
      const priority = product =>
        (product.is_home_featured ? 2 : 0) + (favourites.has(String(product.id)) ? 1 : 0);
      const priorityDifference = priority(b) - priority(a);
      if (priorityDifference) return priorityDifference;
      const aDate = Date.parse(a.created_at || "") || 0;
      const bDate = Date.parse(b.created_at || "") || 0;
      return bDate - aDate;
    }).slice(0, 5);
  }

  function showcasePrice(product) {
    if (product.price == null || product.price === "") return "Price on request";
    return money(product.price) + " per " + String(product.price_unit_label || product.price_unit || "unit");
  }

  function showcaseBadge(product) {
    if (savedFavourites().includes(String(product.id))) return "MOST-LIKED PICK";
    return product.is_home_featured ? "FEATURED PICK" : "MENU PICK";
  }

  function showcaseDetailsMarkup(product) {
    const href = "/product/" + encodeURIComponent(slugFor(product));
    const title = escapeHtml(product.name || "Menu favourite");
    const category = categoryName(product.category_id, product.category?.name || product.category_name || "Steptown");
    const description = String(product.description || [
      product.description_1, product.description_2, product.description_3
    ].filter(Boolean).join(" · ") || "Made with care by steptown.").trim();
    const tags = [product.description_1, product.description_2, product.description_3]
      .map(value => String(value || "").trim()).filter(Boolean).slice(0, 3);
    return '<div class="category-featured-info" data-category-hero-meta>' +
      '<div class="category-featured-copy">' +
        '<p class="category-featured-category hero-reveal" style="--hero-stagger:0">' + escapeHtml(category) + '</p>' +
        '<a href="' + href + '" class="category-featured-title hero-reveal" style="--hero-stagger:1">' + title + '</a>' +
        '<p class="category-featured-description hero-reveal" style="--hero-stagger:2">' + escapeHtml(description) + '</p>' +
        (tags.length ? '<div class="category-featured-tags hero-reveal" style="--hero-stagger:3">' +
          tags.map(value => '<span>' + escapeHtml(value) + '</span>').join("") + '</div>' : '') +
      '</div>' +
      '<div class="category-featured-purchase hero-reveal" style="--hero-stagger:4">' +
        '<strong class="category-featured-price">' + escapeHtml(showcasePrice(product)) + '</strong>' +
        '<button class="category-featured-add" type="button" data-category-featured-add="' + escapeHtml(product.id) + '">' +
          '<span aria-hidden="true">+</span> Add' +
        '</button>' +
      '</div>' +
    '</div>';
  }

  function renderShowcaseDots() {
    if (!categoryShowcase) return;
    const dots = categoryShowcase.querySelector(".category-featured-dots");
    if (!dots) return;
    dots.innerHTML = showcaseItems.map((item, index) =>
      '<button type="button" class="category-featured-dot' + (index === showcaseIndex ? ' is-active' : '') +
      '" data-category-featured-dot="' + index + '" aria-label="Show featured item ' + (index + 1) +
      '" aria-pressed="' + (index === showcaseIndex) + '"><span></span></button>'
    ).join("");
  }

  function updateShowcaseDetails(index, animate = true) {
    const product = showcaseItems[index];
    if (!product || !categoryShowcase) return;
    const badge = categoryShowcase.querySelector("[data-category-hero-badge]");
    const counter = categoryShowcase.querySelector("[data-category-hero-counter]");
    const favourite = categoryShowcase.querySelector("[data-category-featured-favourite]");
    const meta = categoryShowcase.querySelector("[data-category-hero-meta]");
    if (badge) badge.textContent = showcaseBadge(product);
    if (counter) counter.textContent = (index + 1) + " / " + showcaseItems.length;
    if (favourite) {
      const liked = savedFavourites().includes(String(product.id));
      favourite.dataset.categoryFeaturedFavourite = String(product.id);
      favourite.classList.toggle("is-saved", liked);
      favourite.setAttribute("aria-pressed", String(liked));
      favourite.setAttribute("aria-label", (liked ? "Remove from" : "Add to") + " favourites");
    }
    if (meta) {
      const holder = document.createElement("div");
      holder.innerHTML = showcaseDetailsMarkup(product);
      meta.replaceWith(holder.firstElementChild);
    }
    renderShowcaseDots();
    if (animate && !showcaseReducedMotion) {
      const nextMeta = categoryShowcase.querySelector("[data-category-hero-meta]");
      nextMeta?.classList.add("is-entering");
    }
  }

  function startShowcaseRotation(duration = SHOWCASE_INTERVAL) {
    if (showcaseTimer) window.clearTimeout(showcaseTimer);
    showcaseTimer = null;
    showcaseRemaining = Math.max(50, Number(duration) || SHOWCASE_INTERVAL);
    categoryShowcase?.style.setProperty("--hero-progress-duration", showcaseRemaining + "ms");
    if (showcaseItems.length < 2 || showcasePauseReasons.size || document.hidden) return;
    showcaseDeadline = Date.now() + showcaseRemaining;
    categoryShowcase?.classList.remove("is-paused");
    categoryShowcase?.style.setProperty("--hero-progress-duration", showcaseRemaining + "ms");
    showcaseTimer = window.setTimeout(() => {
      showcaseTimer = null;
      showcaseRemaining = SHOWCASE_INTERVAL;
      void transitionShowcaseTo((showcaseIndex + 1) % showcaseItems.length, false);
    }, showcaseRemaining);
  }

  function pauseShowcase(reason) {
    if (showcasePauseReasons.has(reason)) return;
    if (!showcasePauseReasons.size && showcaseTimer) {
      showcaseRemaining = Math.max(50, showcaseDeadline - Date.now());
      window.clearTimeout(showcaseTimer);
      showcaseTimer = null;
    }
    showcasePauseReasons.add(reason);
    categoryShowcase?.classList.add("is-paused");
  }

  function resumeShowcase(reason) {
    if (!showcasePauseReasons.delete(reason)) return;
    if (!showcasePauseReasons.size) {
      categoryShowcase?.classList.remove("is-paused");
      if (!showcaseTransitioning) startShowcaseRotation(showcaseRemaining);
    }
  }

  async function transitionShowcaseTo(nextIndex, manual = true) {
    if (!categoryShowcase || showcaseItems.length < 2 || showcaseTransitioning) return;
    const targetIndex = (nextIndex + showcaseItems.length) % showcaseItems.length;
    const target = showcaseItems[targetIndex];
    const targetImage = showcaseImageFor(target);
    if (!manual && (showcasePauseReasons.size || document.hidden)) {
      startShowcaseRotation(showcaseRemaining || SHOWCASE_INTERVAL);
      return;
    }
    if (showcaseTimer) window.clearTimeout(showcaseTimer);
    showcaseTimer = null;
    showcaseTransitioning = true;
    if (manual) showcaseRemaining = SHOWCASE_INTERVAL;
    if (targetImage) await preloadShowcaseImage(targetImage);
    if (!manual && (showcasePauseReasons.size || document.hidden)) {
      showcaseTransitioning = false;
      startShowcaseRotation(showcaseRemaining || SHOWCASE_INTERVAL);
      return;
    }

    const currentKey = showcaseActiveLayer;
    const incomingKey = currentKey === "a" ? "b" : "a";
    const currentLayer = categoryShowcase.querySelector('[data-category-hero-layer="' + currentKey + '"]');
    const incomingLayer = categoryShowcase.querySelector('[data-category-hero-layer="' + incomingKey + '"]');
    if (!currentLayer || !incomingLayer) {
      showcaseTransitioning = false;
      return;
    }
    showcaseIndex = targetIndex;

    if (targetImage) {
      incomingLayer.hidden = false;
      incomingLayer.src = targetImage;
      incomingLayer.alt = (target.name || "steptown menu item") + " photo";
    } else {
      incomingLayer.removeAttribute("src");
      incomingLayer.alt = "";
      incomingLayer.hidden = true;
    }

    updateShowcaseDetails(targetIndex, true);
    categoryShowcase.querySelector(".category-photo-featured")?.classList.add("is-details-entering");
    categoryShowcase.classList.add("is-transitioning");
    incomingLayer.className = "category-hero-layer is-incoming";
    currentLayer.classList.add("is-outgoing");

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        incomingLayer.classList.add("is-visible");
      });
    });

    window.setTimeout(() => {
      currentLayer.className = "category-hero-layer";
      currentLayer.hidden = true;
      incomingLayer.className = "category-hero-layer is-current";
      incomingLayer.hidden = false;
      showcaseActiveLayer = incomingKey;
      categoryShowcase.dataset.activeLayer = incomingKey;
      categoryShowcase.classList.remove("is-transitioning");
      categoryShowcase.querySelector(".category-photo-featured")?.classList.remove("is-details-entering");
      showcaseTransitioning = false;

      const upcoming = showcaseItems[(showcaseIndex + 1) % showcaseItems.length];
      const upcomingImage = showcaseImageFor(upcoming);
      if (upcomingImage) {
        void preloadShowcaseImage(upcomingImage);
        currentLayer.src = upcomingImage;
        currentLayer.alt = (upcoming.name || "steptown menu item") + " photo";
        currentLayer.hidden = false;
      } else {
        currentLayer.removeAttribute("src");
        currentLayer.alt = "";
        currentLayer.hidden = true;
      }
      startShowcaseRotation(SHOWCASE_INTERVAL);
    }, showcaseReducedMotion ? 1 : 900);
  }

  function renderCategoryPhotoShowcase(items) {
    if (!categoryShowcase || !categoryRoute) return "";
    if (!items.length) {
      showcaseItems = [];
      showcaseIndex = 0;
      if (showcaseTimer) window.clearTimeout(showcaseTimer);
      showcaseTimer = null;
      categoryShowcase.classList.remove("category-photo-showcase", "is-transitioning", "is-paused");
      categoryShowcase.innerHTML = "";
      return "";
    }

    showcaseItems = sortShowcaseProducts(items);
    showcaseIndex = 0;
    showcaseActiveLayer = "a";
    const featured = showcaseItems[0];
    const next = showcaseItems[1] || featured;
    const image = showcaseImageFor(featured);
    const nextImage = showcaseImageFor(next);
    const title = escapeHtml(featured.name || "Menu favourite");
    const href = "/product/" + encodeURIComponent(slugFor(featured));
    const liked = savedFavourites().includes(String(featured.id));

    categoryShowcase.classList.add("category-photo-showcase");
    categoryShowcase.dataset.activeLayer = "a";
    categoryShowcase.setAttribute("aria-label", "Featured menu products");
    categoryShowcase.innerHTML =
      '<article class="category-photo-featured category-photo-featured-carousel" aria-roledescription="carousel" aria-label="Featured menu items">' +
        '<div class="category-hero-visual">' +
          '<a class="category-photo-featured-image" href="' + href + '" aria-label="View ' + title + '">' +
            (image
              ? '<img class="category-hero-layer is-current" data-category-hero-layer="a" src="' + escapeHtml(image) + '" alt="' + title + ' photo" fetchpriority="high" decoding="async">' +
                '<img class="category-hero-layer" data-category-hero-layer="b" src="' + escapeHtml(nextImage || image) + '" alt="" aria-hidden="true" decoding="async">'
              : '<span class="category-photo-placeholder">steptown</span>') +
            '<span class="category-photo-shade"></span>' +
          '</a>' +
          '<div class="category-hero-topline">' +
            '<span class="category-photo-badge" data-category-hero-badge>' + escapeHtml(showcaseBadge(featured)) + '</span>' +
            '<span class="category-hero-counter" data-category-hero-counter>1 / ' + showcaseItems.length + '</span>' +
          '</div>' +
          '<button class="category-featured-favourite' + (liked ? " is-saved" : "") + '" type="button"' +
            ' data-category-featured-favourite="' + escapeHtml(featured.id) + '"' +
            ' aria-label="' + (liked ? "Remove from" : "Add to") + ' favourites" aria-pressed="' + liked + '">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.7Z"></path></svg>' +
          '</button>' +
          '<button type="button" class="category-hero-arrow category-hero-prev" data-category-hero-prev aria-label="Previous featured item">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>' +
          '</button>' +
          '<button type="button" class="category-hero-arrow category-hero-next" data-category-hero-next aria-label="Next featured item">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>' +
          '</button>' +
        '</div>' +
        showcaseDetailsMarkup(featured) +
      '</article>' +
      '<div class="category-featured-dots" role="group" aria-label="Featured products">' +
        showcaseItems.map((item, index) =>
          '<button type="button" class="category-featured-dot' + (index === 0 ? ' is-active' : '') +
          '" data-category-featured-dot="' + index + '" aria-label="Show featured item ' + (index + 1) +
          '" aria-pressed="' + (index === 0) + '"><span></span></button>'
        ).join("") +
      '</div>';
    if (image) {
      void preloadShowcaseImage(image);
      if (nextImage) void preloadShowcaseImage(nextImage);
    }
    return String(featured.id);
  }

  let touchStartPoint = null;
  categoryShowcase.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") pauseShowcase("hover");
  });
  categoryShowcase.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") resumeShowcase("hover");
    if (touchStartPoint && event.pointerType === "touch") {
      touchStartPoint = null;
      resumeShowcase("touch");
    }
  });
  categoryShowcase.addEventListener("focusin", () => pauseShowcase("focus"));
  categoryShowcase.addEventListener("focusout", event => {
    if (!categoryShowcase.contains(event.relatedTarget)) resumeShowcase("focus");
  });
  categoryShowcase.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch") {
      touchStartPoint = { x:event.clientX, y:event.clientY };
      pauseShowcase("touch");
    }
  });
  categoryShowcase.addEventListener("pointerup", event => {
    if (event.pointerType !== "touch" || !touchStartPoint) return;
    const dx = event.clientX - touchStartPoint.x;
    const dy = event.clientY - touchStartPoint.y;
    touchStartPoint = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      event.preventDefault();
      void transitionShowcaseTo(showcaseIndex + (dx < 0 ? 1 : -1), true);
    }
    resumeShowcase("touch");
  });
  categoryShowcase.addEventListener("pointercancel", () => {
    touchStartPoint = null;
    resumeShowcase("touch");
  });
  categoryShowcase.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      void transitionShowcaseTo(showcaseIndex + (event.key === "ArrowRight" ? 1 : -1), true);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseShowcase("hidden");
    else resumeShowcase("hidden");
  });

    function renderProducts() {
    const productRoute = pathname.startsWith("/product/");
    const productSlug = productRoute ? pathname.split("/").filter(Boolean).at(-1) : "";
    let filtered = visibleProducts();
    if (productRoute) filtered = products.filter(product => slugFor(product) === productSlug || product.id === productSlug);
    if (categoryRoute && !productRoute) {
      renderCategoryPhotoShowcase(filtered);
      startShowcaseRotation(SHOWCASE_INTERVAL);
    }
    if (productHeading) productHeading.textContent = productRoute ? (filtered[0]?.name || "Product not found") : "Explore the menu";
    if (catalogCount) {
      const total = Number.isFinite(catalogTotal) ? catalogTotal : filtered.length;
      catalogCount.textContent = productRoute ? "" : total + (total === 1 ? " item" : " items");
    }
    const filterDescription = document.querySelector("#catalog-filter-description");
    if (filterDescription && !productRoute) {
      const category = categories.find(item => String(item.id) === String(selectedCategory));
      const categoryText = category ? normalizeCategoryLabel(category.name) : "all categories";
      const queryText = String(menuSearch || "").trim();
      filterDescription.textContent = queryText
        ? "Showing " + categoryText + " matching “" + queryText + "”."
        : category ? "Showing menu items in " + categoryText + "." : "Browse our latest catering, barbecue and cake selections.";
    }
    if (!filtered.length) {
      productGrid.innerHTML = "";
      const hasFilters = Boolean(String(menuSearch || "").trim()) || selectedCategory !== "all" || Boolean(categorySlug);
      catalogStatus.innerHTML = productRoute
        ? "This product could not be found."
        : hasFilters
          ? 'No menu items match these filters. <button type="button" class="catalog-reset" data-reset-filters>Reset filters</button>'
          : (products.length ? "No menu items are available right now." : "Our menu is being prepared. Contact Steptown for today’s catering options.");
      catalogStatus.hidden = false;
      return;
    }
    catalogStatus.hidden = true;
    productGrid.classList.toggle("product-detail-grid", productRoute);
    productGrid.dataset.productList = "shared";
    productGrid.dataset.productView = productRoute ? "detail" : (categoryRoute ? "categories" : "home");
    productGrid.setAttribute("aria-label", productRoute ? "Steptown product details" : "Steptown products");

    if (productRoute) {
      const currentProduct = filtered[0];
      const currentCategory = categoryName(currentProduct.category_id, currentProduct.category?.name || currentProduct.category_name || "Steptown");
      const relatedProducts = products.filter(product =>
        String(product.id) !== String(currentProduct.id) &&
        categoryName(product.category_id, product.category?.name || product.category_name || "Steptown").toLowerCase() === currentCategory.toLowerCase()
      );
      const favourites = savedFavourites();
      productGrid.innerHTML = renderProductPage(currentProduct, {
        categoryName: currentCategory,
        liked: favourites.includes(String(currentProduct.id)),
        favouriteIds: favourites,
        relatedProducts
      });
      activeRatingProductId = String(currentProduct.id);
      activeRatingSelection = 0;
      void loadDetailRating(currentProduct);
    } else {
      productGrid.innerHTML = filtered.map((product, index) => renderProductCard(product, {
        categoryName: categoryName(product.category_id, product.category?.name || product.category_name || "Steptown"),
        liked: savedFavourites().includes(String(product.id)),
        eager: index === 0
      })).join("");
      if (categoryRoute) syncFeaturedProductCardVisibility(featuredCategoryProductId);
    }
    if (productRoute) {
      const product = filtered[0];
      const title = product.name + " | Steptown";
      document.title = title;
      const description = document.querySelector('meta[name="description"]');
      if (description) description.content = product.description || title;
    }
  }
  async function syncFavouriteAccount(ids) {
    try {
      const sessionResponse = await fetch("/api/session", { credentials: "same-origin" });
      const session = await sessionResponse.json();
      if (!session.authenticated) return;
      await apiFetch("/api/profile/favourites", { method: "PUT", body: { product_ids: ids } });
    } catch (error) { console.warn("Favourite sync deferred:", error.message); }
  }
  let activeRatingProductId = "";
  let activeRatingSelection = 0;

  function syncDetailRatingPicker(value) {
    const selected = Math.max(0, Math.min(5, Number(value) || 0));
    const picker = productGrid?.querySelector("[data-rating-picker]");
    if (!picker) return;
    picker.querySelectorAll("[data-set-rating]").forEach(button => {
      const rating = Number(button.dataset.setRating);
      button.classList.toggle("is-selected", rating <= selected);
      button.setAttribute("aria-pressed", String(rating === selected));
    });
    const label = picker.querySelector("[data-rating-choice-label]");
    if (label) label.textContent = selected ? selected + "/5 selected" : "Select 1–5 stars";
    const saveButton = picker.querySelector("[data-save-rating]");
    if (saveButton) saveButton.disabled = selected < 1;
  }

  function applyDetailRatingSummary(summary) {
    const average = summary.average_rating == null ? null : Number(summary.average_rating);
    const count = Number(summary.rating_count || 0);
    const current = productGrid?.querySelector("[data-current-rating]");
    const stars = productGrid?.querySelector("[data-rating-average-stars]");
    const own = productGrid?.querySelector("[data-user-rating]");
    if (current) current.textContent = count && average != null
      ? average.toFixed(1) + " / 5 · " + count + (count === 1 ? " rating" : " ratings")
      : "No ratings yet";
    if (stars) {
      const filled = average == null ? 0 : Math.round(average);
      stars.textContent = "★".repeat(filled) + "☆".repeat(5 - filled);
      stars.setAttribute("aria-label", average == null ? "No average rating" : "Average " + average.toFixed(1) + " out of 5");
    }
    if (own) {
      own.hidden = !summary.user_rating;
      own.textContent = summary.user_rating ? "Your rating: " + summary.user_rating + "/5" : "";
    }
    const infoRating = productGrid?.querySelector("[data-product-info-rating]");
    if (infoRating) infoRating.textContent = count && average != null
      ? average.toFixed(1) + " / 5 · " + count + (count === 1 ? " rating" : " ratings")
      : "No ratings yet";
    activeRatingSelection = Number(summary.user_rating || 0);
    syncDetailRatingPicker(activeRatingSelection);
  }

  async function loadDetailRating(product) {
    const productId = String(product?.id || "");
    if (!productId) return;
    const status = productGrid?.querySelector("[data-rating-error]");
    try {
      const response = await fetch("/api/catalog/ratings?product_id=" + encodeURIComponent(productId), {
        credentials:"same-origin", headers:{Accept:"application/json"}, cache:"no-store"
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Product ratings could not be loaded.");
      if (activeRatingProductId !== productId) return;
      applyDetailRatingSummary(payload);
      if (status) status.textContent = "";
    } catch (error) {
      if (activeRatingProductId === productId && status) status.textContent = error.message || "Product ratings could not be loaded.";
    }
  }

  async function saveDetailRating() {
    const productId = activeRatingProductId;
    const rating = activeRatingSelection;
    const status = productGrid?.querySelector("[data-rating-error]");
    const button = productGrid?.querySelector("[data-save-rating]");
    if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5) return;
    if (status) status.textContent = "";
    if (button) { button.disabled = true; button.textContent = "Saving…"; }
    try {
      const response = await apiFetch("/api/catalog/rating", {
        method:"POST", body:{product_id:productId,rating}
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 401) {
        if (status) {
          status.textContent = "Sign in to save your rating. ";
          const link = document.createElement("a");
          link.href = "/login?next=" + encodeURIComponent(window.location.pathname);
          link.textContent = "Sign in";
          status.append(link);
        }
        return;
      }
      if (!response.ok) throw new Error(payload.error || "Your rating could not be saved.");
      if (activeRatingProductId === productId) applyDetailRatingSummary(payload);
      if (status) status.textContent = "Your rating has been saved.";
    } catch (error) {
      if (status) status.textContent = error.message || "Your rating could not be saved.";
    } finally {
      if (button?.isConnected) {
        button.textContent = "Save rating";
        button.disabled = activeRatingSelection < 1;
      }
    }
  }

  function renderCart() {
    const itemCount = cartItemCount(cart);
    const label = itemCount > 0 ? "Cart, " + itemCount + " items" : "Cart";
    if (cartCount) {
      cartCount.textContent = itemCount > 99 ? "99+" : String(itemCount);
      cartCount.hidden = itemCount <= 0;
    }
    if (headerCartCount) {
      headerCartCount.textContent = itemCount > 99 ? "99+" : String(itemCount);
      headerCartCount.hidden = itemCount <= 0;
    }
    if (mobileCartOpen) mobileCartOpen.setAttribute("aria-label", label);
    if (headerCartButton) headerCartButton.setAttribute("aria-label", label + " — open basket");
  }
  function addProduct(productId) {
    const product = products.find((item) => String(item.id) === String(productId));
    if (!product?.id) {
      showProductToast("This menu item is unavailable. Refresh the menu and try again.");
      return false;
    }

    const productImages = Array.isArray(product.images) ? product.images : [];
    const firstImage = productImages[0];
    const image = (typeof firstImage === "string" ? firstImage : firstImage?.url) ||
      (Array.isArray(product.image_urls) ? product.image_urls[0] : "") ||
      product.image_url || "";
    const rawPrice = product.price;
    const price = rawPrice === null || rawPrice === undefined || rawPrice === ""
      ? null : Number(rawPrice);
    const item = {
      product_id: String(product.id),
      slug: String(product.slug || ""),
      name: String(product.name || "Menu item"),
      description: String(product.description || ""),
      description_1: String(product.description_1 || ""),
      description_2: String(product.description_2 || ""),
      description_3: String(product.description_3 || ""),
      category_name: categoryName(product.category_id),
      price: Number.isFinite(price) ? price : null,
      price_unit: String(product.price_unit || "unit"),
      price_unit_label: String(product.price_unit_label || product.price_unit || "unit"),
      image_url: safeImageUrl(image),
      quantity: 1
    };

    const existing = cart.some(entry => entry.product_id === item.product_id);
    if (!existing && cart.length >= 50) {
      showProductToast("Your cart can contain up to 50 different products.");
      return false;
    }
    cart = addCartItem(cart, item);
    if (!saveCart()) {
      showProductToast("Your cart could not be saved. Check your browser storage.");
      return false;
    }
    renderCart();
    void persistAccountCartOnly();
    return true;
  }

  const menuPageSize = 36;
  let catalogTotal = 0;
  let categoryFilterOverride = false;
  const menuCacheKey = "vitanova-menu-v2:" + (categorySlug || "all");
  let menuOffset = 0;
  let menuHasMore = false;
  let menuSearch = initialSearch.trim();
  let menuLoadingMore = false;
  let searchTimer = null;

  function parseMenuCache() {
    try {
      const raw = localStorage.getItem(menuCacheKey);
      const value = raw ? JSON.parse(raw) : null;
      return value && Array.isArray(value.categories) && Array.isArray(value.products) ? value : null;
    } catch { return null; }
  }
  function saveMenuCache(data) {
    try {
      localStorage.setItem(menuCacheKey, JSON.stringify({
        cachedAt: Date.now(),
        categories,
        products,
        total: Number(data?.total ?? products.length),
        hasMore: menuHasMore
      }));
    } catch (error) { console.warn("Menu cache unavailable:", error.message); }
  }
  function applyMenuPage(data, append = false) {
    if (Array.isArray(data.categories) && data.categories.length) categories = data.categories;
    const incoming = Array.isArray(data.products) ? data.products : [];
    catalogTotal = Number.isFinite(Number(data.total)) ? Number(data.total) : (append ? catalogTotal : incoming.length);
    products = append ? [...products, ...incoming] : incoming;
    menuOffset = products.length;
    menuHasMore = Boolean(data.hasMore);
    if (categorySlug) {
      const requestedCategory = categories.find(item =>
        item.slug === categorySlug || item.id === categorySlug || categorySlugFor(item) === categorySlug.toLowerCase()
      );
      selectedCategory = requestedCategory ? requestedCategory.id : "__missing_category__";
      document.body.classList.add("route-category-detail");
      const routeTitle = document.querySelector(".route-catalog-heading h1");
      if (routeTitle) routeTitle.textContent = normalizeCategoryLabel(requestedCategory?.name || "Category not found");
      const routeIntro = document.querySelector(".route-catalog-heading > p:not(.eyebrow)");
      if (routeIntro) routeIntro.textContent = requestedCategory?.description || "Browse the menu items in this category.";
      const routeHeading = document.querySelector(".route-catalog-heading");
      if (routeHeading && !routeHeading.querySelector(".category-back-link")) {
        const back = document.createElement("a");
        back.className = "category-back-link";
        back.href = "/categories";
        back.textContent = "All categories";
        routeHeading.append(back);
      }
    }
    renderCategories();
    renderCategoryFilters();
    renderProducts();
    if (catalogStatus) catalogStatus.hidden = true;
    syncLoadMore();
  }
  function ensureLoadMore() {
    let host = document.querySelector("#catalog-pagination");
    if (!host) {
      host = document.createElement("div");
      host.id = "catalog-pagination";
      host.className = "catalog-pagination";
      productGrid.insertAdjacentElement("afterend", host);
    }
    if (!host.querySelector("button")) {
      host.innerHTML = '<button type="button" class="button button-dark" id="catalog-load-more">Load more</button>';
      host.querySelector("button").addEventListener("click", () => loadMoreProducts());
    }
    return host;
  }
  function syncLoadMore() {
    const host = ensureLoadMore();
    host.hidden = !menuHasMore;
    const button = host.querySelector("button");
    if (button) {
      button.disabled = menuLoadingMore;
      button.textContent = menuLoadingMore ? "Loading…" : "Load more";
    }
    if (menuHasMore && "IntersectionObserver" in window && !host.dataset.observing) {
      host.dataset.observing = "true";
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) void loadMoreProducts();
      }, { rootMargin: "320px 0px" });
      observer.observe(host);
    }
  }
  async function fetchMenuPage(offset = 0, search = "", append = false) {
    const params = new URLSearchParams({ limit: String(menuPageSize), offset: String(offset) });
    if (categoryRoute) {
      if (selectedCategory !== "all") {
        const selected = categories.find(item => String(item.id) === String(selectedCategory));
        if (selected?.slug) params.set("category", selected.slug);
        else if (categorySlug && !categoryFilterOverride) params.set("category", categorySlug);
      } else if (categorySlug && !categoryFilterOverride) {
        params.set("category", categorySlug);
      }
    }
    if (search) params.set("q", search);
    const response = await fetch("/api/catalog?" + params.toString(), {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "default"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The menu could not be loaded.");
    applyMenuPage(data, append);
    if (!search) saveMenuCache(data);
    return data;
  }
  async function loadMoreProducts() {
    if (menuLoadingMore || !menuHasMore) return;
    menuLoadingMore = true;
    syncLoadMore();
    try { await fetchMenuPage(menuOffset, menuSearch, true); }
    catch (error) { console.warn("More menu items could not load:", error.message); }
    finally { menuLoadingMore = false; syncLoadMore(); }
  }
  async function loadProductDetails() {
    catalogStatus.hidden = false;
    catalogStatus.textContent = "Loading product details…";
    try {
      const [productResponse, menuResponse] = await Promise.all([
        fetch("/api/catalog/product?reference=" + encodeURIComponent(productSlugRoute), {
          credentials:"same-origin", headers:{Accept:"application/json"}, cache:"no-store"
        }),
        fetch("/api/catalog?limit=1&offset=0", {
          credentials:"same-origin", headers:{Accept:"application/json"}, cache:"default"
        })
      ]);
      const productPayload = await productResponse.json().catch(() => ({}));
      if (!productResponse.ok || !productPayload.product) {
        throw new Error(productPayload.error || "This product could not be found.");
      }
      const product = productPayload.product;
      const menuPayload = await menuResponse.json().catch(() => ({}));
      categories = Array.isArray(menuPayload.categories) ? menuPayload.categories : [];
      const category = categories.find(item => String(item.id) === String(product.category_id)) ||
        categories.find(item => String(item.slug || "").toLowerCase() === String(product.category_slug || product.category?.slug || "").toLowerCase());
      const relatedCategorySlug = String(category?.slug || product.category_slug || product.category?.slug || "").trim();
      const relatedParams = new URLSearchParams({limit:"36",offset:"0"});
      if (relatedCategorySlug) relatedParams.set("category", relatedCategorySlug);
      const relatedResponse = await fetch("/api/catalog?" + relatedParams.toString(), {
        credentials:"same-origin", headers:{Accept:"application/json"}, cache:"default"
      });
      const relatedPayload = await relatedResponse.json().catch(() => ({}));
      const related = relatedResponse.ok && Array.isArray(relatedPayload.products) ? relatedPayload.products : [];
      const sameCategory = related.filter(item =>
        String(item.id) !== String(product.id) &&
        (String(item.category_id) === String(product.category_id) ||
          categoryName(item.category_id, item.category?.name || item.category_name).toLowerCase() ===
          categoryName(product.category_id, product.category?.name || product.category_name).toLowerCase())
      );
      products = [product, ...sameCategory];
      renderProducts();
      catalogStatus.hidden = true;
    } catch (error) {
      console.error("Product detail could not be loaded:", error);
      productGrid.innerHTML = "";
      catalogStatus.hidden = false;
      catalogStatus.textContent = error.message || "This product could not be loaded right now.";
    }
  }

  async function loadCatalog() {
    let initial = null;
    const embedded = document.querySelector("#step-menu-initial-data");
    if (embedded) {
      try { initial = JSON.parse(embedded.textContent || "{}"); } catch (error) { console.warn("Initial menu data was invalid:", error); }
    }
    if (!initial?.products?.length) initial = parseMenuCache();
    if (initial?.products?.length) {
      categories = initial.categories || [];
      applyMenuPage(initial);
      saveMenuCache(initial);
    } else {
      catalogStatus.hidden = false;
      catalogStatus.textContent = "Loading the Steptown menu…";
    }
    if (!supabaseConfigured || !supabase) {
      if (!products.length) catalogStatus.textContent = "The online menu is not connected yet. Please contact Steptown directly.";
      return;
    }
    try {
      // Hydrate from the server cache in the background while embedded or
      // last-known products remain visible and interactive.
      await fetchMenuPage(0, menuSearch, false);
    } catch (error) {
      console.error("Steptown catalogue refresh failed:", error);
      if (!products.length) {
        catalogStatus.hidden = false;
        catalogStatus.innerHTML = 'We could not load the menu right now. Please <a href="https://wa.me/250793607387" target="_blank" rel="noopener">contact Steptown on WhatsApp</a>.';
      }
    }
  }
  // Category cards and filter chips navigate to real /categories/:slug routes.

  bindProductGallery(productGrid);
  productGrid.addEventListener("click", (event) => {
    const clickedCard = event.target.closest("[data-product-card]");
    const cardControl = event.target.closest("a,button,input,select,textarea,[data-related-scroll],[data-set-rating]");
    if (clickedCard && !cardControl && !clickedCard.classList.contains("product-card-detail")) {
      const destination = clickedCard.querySelector(".product-open")?.href;
      if (destination) window.location.assign(destination);
      return;
    }
    const backButton = event.target.closest("[data-product-back]");
    if (backButton) {
      event.preventDefault();
      try {
        const previous = new URL(document.referrer);
        if (previous.origin === window.location.origin && previous.pathname !== window.location.pathname) {
          window.history.back();
        } else {
          window.location.assign("/categories");
        }
      } catch {
        window.location.assign("/categories");
      }
      return;
    }
    const relatedScroll = event.target.closest("[data-related-scroll]");
    if (relatedScroll) {
      const track = productGrid.querySelector(".product-related-track");
      if (track) {
        const direction = relatedScroll.dataset.relatedScroll === "next" ? 1 : -1;
        track.scrollBy({left:direction * Math.max(220, track.clientWidth * .72),behavior:"smooth"});
      }
      return;
    }
    const ratingChoice = event.target.closest("[data-set-rating]");
    if (ratingChoice) {
      activeRatingSelection = Number(ratingChoice.dataset.setRating);
      syncDetailRatingPicker(activeRatingSelection);
      return;
    }
    const saveRating = event.target.closest("[data-save-rating]");
    if (saveRating) {
      void saveDetailRating();
      return;
    }
    const favourite = event.target.closest("[data-favourite]");
    if (favourite) {
      let saved = readFavouriteIds();
      const id = favourite.dataset.favourite;
      saved = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
      writeFavouriteIds(saved);
      favourite.classList.toggle("is-saved", saved.includes(id));
      favourite.setAttribute("aria-pressed", String(saved.includes(id)));
      favourite.setAttribute("aria-label", (saved.includes(id) ? "Remove from" : "Add to") + " favourites");
      void syncFavouriteAccount(saved);
      return;
    }
    const button = event.target.closest("[data-add-product]");
    if (button) {
      event.preventDefault();
      event.stopPropagation();
      const added = addProduct(button.dataset.addProduct);
      if (!added) return;
      flashCartButton(button);
      let toast = document.querySelector(".store-toast");
      if (!toast) {
        toast = document.createElement("div");
        toast.className = "store-toast";
        toast.setAttribute("role","status");
        toast.setAttribute("aria-live","polite");
        document.body.append(toast);
      }
      toast.innerHTML = 'Added to cart <a href="/cart">View cart</a>';
      toast.classList.add("is-visible");
      clearTimeout(toast._stepTimer);
      toast._stepTimer = setTimeout(() => toast.classList.remove("is-visible"),2400);
    }
  });
  categoryShowcase.addEventListener("click", event => {
    const dot = event.target.closest("[data-category-featured-dot]");
    if (dot) {
      event.preventDefault();
      const nextIndex = Number(dot.dataset.categoryFeaturedDot);
      if (Number.isInteger(nextIndex) && nextIndex >= 0 && nextIndex < showcaseItems.length) {
        void transitionShowcaseTo(nextIndex, true);
      }
      return;
    }
    const previous = event.target.closest("[data-category-hero-prev]");
    const next = event.target.closest("[data-category-hero-next]");
    if (previous || next) {
      event.preventDefault();
      void transitionShowcaseTo(showcaseIndex + (next ? 1 : -1), true);
      return;
    }
    const addButton = event.target.closest("[data-category-featured-add]");
    if (addButton) {
      event.preventDefault();
      event.stopPropagation();
      const id = String(addButton.dataset.categoryFeaturedAdd || "");
      if (!id) return;
      const added = addProduct(id);
      if (!added) return;
      showProductToast("Added to your basket");
      addButton.textContent = "Added";
      addButton.disabled = true;
      window.setTimeout(() => {
        if (addButton.isConnected) {
          addButton.innerHTML = '<span aria-hidden="true">+</span> Add';
          addButton.disabled = false;
        }
      }, 1200);
      return;
    }

    const favourite = event.target.closest("[data-category-featured-favourite]");
    if (!favourite) return;
    event.preventDefault();
    event.stopPropagation();
    const id = String(favourite.dataset.categoryFeaturedFavourite || "");
    if (!id) return;
    const saved = readFavouriteIds();
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
    writeFavouriteIds(next);
    void syncFavouriteAccount(next);
    renderProducts();
  });

  async function resetCategoryFilters() {
    selectedCategory = "all";
    categoryFilterOverride = true;
    menuSearch = "";
    if (searchInput) {
      searchInput.value = "";
      searchInput.dispatchEvent(new Event("input", { bubbles:true }));
    }
    renderCategoryFilters();
    if (searchTimer) clearTimeout(searchTimer);
    try { await fetchMenuPage(0, "", false); }
    catch (error) { console.warn("Could not reset menu filters:", error.message); }
  }

  categoryFilterRow?.addEventListener("click", event => {
    const button = event.target.closest("[data-category-filter]");
    if (!button) return;
    event.preventDefault();
    const value = String(button.dataset.categoryFilter || "all");
    selectedCategory = value === "all" ? "all" : value;
    categoryFilterOverride = true;
    renderCategoryFilters();
    if (searchTimer) clearTimeout(searchTimer);
    void fetchMenuPage(0, menuSearch, false).catch(error =>
      console.warn("Category filter could not be loaded:", error.message)
    );
  });

  catalogStatus?.addEventListener("click", event => {
    if (event.target.closest("[data-reset-filters]")) {
      event.preventDefault();
      void resetCategoryFilters();
    }
  });

  searchInput?.addEventListener("input", () => {
    menuSearch = searchInput.value.trim();
    const clearButton = document.querySelector("[data-clear-menu-search]");
    if (clearButton) clearButton.hidden = !menuSearch;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      try { await fetchMenuPage(0, menuSearch, false); }
      catch (error) { console.warn("Menu search failed:", error.message); }
    }, 160);
  });

  document.querySelector("[data-clear-menu-search]")?.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input", { bubbles:true }));
    searchInput.focus();
  });
  document.querySelectorAll('.desktop-primary-nav a[href="/categories"], .primary-nav a[href="/categories"], .mobile-dock a[href="/categories"]').forEach(link => {
    const warmMenu = () => fetch("/api/catalog?limit=12&offset=0", { credentials:"same-origin" }).catch(() => {});
    link.addEventListener("pointerenter", warmMenu, { once:true });
    link.addEventListener("focus", warmMenu, { once:true });
    link.addEventListener("touchstart", warmMenu, { once:true, passive:true });
  });
  renderCart();
  void syncAccountCart();
  if (categoryRoute) {
    const syncShowcaseForViewport = () => {
      positionCategorySections();
    };
    syncShowcaseForViewport();
    window.addEventListener("resize", syncShowcaseForViewport, {passive:true});
  }
  if (productDetailRoute) void loadProductDetails();
  else if (pathname !== "/") void loadCatalog();
})();
