import { GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS } from "./cart-config.js";
import { addCartItem, cartItemCount, readCartStorage, writeCartStorage } from "./cart-state.js";
import { readFavouriteIds, writeFavouriteIds } from "./favourites-storage.js";
import { apiFetch } from "./api.js";

const path = window.location.pathname.replace(/\/+$/, "") || "/";
const searchPanel = document.querySelector("#quick-search-panel");
const searchForm = document.querySelector("#quick-search-form");
const searchInput = document.querySelector("#quick-search-input");
const menuSearchInput = document.querySelector("#menu-search");
const deck = document.querySelector("#swipe-deck");
const hint = document.querySelector("#swipe-home-hint");
const categoryControl = document.querySelector("#swipe-category-control");
const categoryToggle = document.querySelector("#swipe-category-toggle");
const categoryLabel = document.querySelector("#swipe-category-label");
const categoryMenu = document.querySelector("#swipe-category-menu");
const mobileDock = document.querySelector(".mobile-dock");
const SWIPE_REDUCED_MOTION = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const SWIPE_THRESHOLD = 85;
const SWIPE_EXIT_MS = SWIPE_REDUCED_MOTION ? 0 : 320;

const CATEGORIES = ["All", "Barbeque", "Cake", "Catering"];
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[character]);

function imageFor(product) {
  const first = Array.isArray(product?.images) ? product.images[0] : null;
  const candidate = product?.image_url ||
    (Array.isArray(product?.image_urls) ? product.image_urls[0] : "") ||
    (typeof first === "string" ? first : first?.url) || "";
  try {
    const url = new URL(String(candidate), window.location.origin);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function categoryFor(product) {
  return String(product?.category_name || product?.category?.name || "Menu");
}

function categoryMatches(selected, product) {
  if (selected === "All") return true;
  const name = categoryFor(product).trim().toLowerCase();
  if (selected === "Cake") return name.includes("cake");
  if (selected === "Barbeque") return name.includes("barbeque") || name.includes("barbecue") || name.includes("bbq");
  return name.includes("catering");
}

function money(value) {
  if (value == null || value === "") return "Price on request";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-RW", { style:"currency", currency:"RWF", maximumFractionDigits:0 }).format(amount)
    : "Price on request";
}

function priceWithUnit(product) {
  const amount = money(product?.price);
  return product?.price == null || product?.price === ""
    ? amount
    : amount + " per " + String(product.price_unit_label || product.price_unit || "unit");
}

function productHighlights(product) {
  return [product?.description_1, product?.description_2, product?.description_3]
    .map(value => String(value || "").trim()).filter(Boolean).slice(0, 3);
}

let allHomeProducts = [];
let visibleHomeProducts = [];
let activeCategory = "All";
let activeSearch = "";
let swipeBusy = false;
let searchTimer = null;
let activeProduct = null;
let activeProductLiked = false;
let activeRatingSelection = 0;
let activeRatingSummary = { rating_count:0, average_rating:null, user_rating:null };
const productCache = new Map();
let relatedProductsCache = new Map();

function setCategoryMenu(open) {
  if (!categoryMenu || !categoryToggle) return;
  categoryMenu.hidden = !open;
  categoryMenu.classList.toggle("is-open", open);
  categoryToggle.setAttribute("aria-expanded", String(open));
}

function syncCategoryMenuSelection() {
  if (!categoryMenu) return;
  categoryMenu.querySelectorAll("[data-home-category]").forEach(button => {
    const selected = button.dataset.homeCategory === activeCategory;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  if (categoryLabel) categoryLabel.textContent = activeCategory;
  categoryToggle?.setAttribute("aria-label", "Filter featured food: " + activeCategory);
}

function filteredProducts() {
  const query = activeSearch.trim().toLowerCase();
  return allHomeProducts.filter(product => {
    if (!categoryMatches(activeCategory, product)) return false;
    const searchable = [
      product.name, product.description, product.description_1, product.description_2,
      product.description_3, categoryFor(product)
    ].filter(Boolean).join(" ").toLowerCase();
    return !query || searchable.includes(query);
  });
}

function filterHomeProducts(value) {
  activeSearch = String(value || "").trim();
  visibleHomeProducts = filteredProducts();
  renderDeck();
}

function renderDeck() {
  if (!deck) return;
  if (!visibleHomeProducts.length) {
    const heading = activeSearch
      ? "No featured picks match that search."
      : (activeCategory === "All" ? "Steptown’s featured picks are being prepared." : "No featured " + activeCategory.toLowerCase() + " picks yet.");
    const copy = activeSearch
      ? "Try another search or choose a different category."
      : "Explore the full menu or ask the team to feature more products.";
    deck.innerHTML = '<div class="swipe-empty"><span aria-hidden="true">✦</span><strong>' +
      escapeHtml(heading) + '</strong><p>' + escapeHtml(copy) +
      '</p><a href="/categories">Explore categories <span aria-hidden="true">↗</span></a></div>';
    if (hint) hint.textContent = "Keep swiping";
    return;
  }

  const cards = visibleHomeProducts.slice(0, 3);
  deck.innerHTML = cards.map((product, index) => {
    const image = imageFor(product);
    const highlights = productHighlights(product);
    const tags = highlights.length ? highlights : [categoryFor(product)];
    const caption = tags.map(value => '<span class="swipe-dish-tag">' + escapeHtml(value) + '</span>').join("");
    const className = index === 0 ? "swipe-card--top" : "swipe-card--layer-" + index;
    return '<article class="swipe-card ' + className + '" data-swipe-card="' + escapeHtml(product.id) + '" data-stack-index="' + index + '"' +
      ' aria-label="' + escapeHtml(product.name || "Menu item") + '">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name || "Steptown menu item") + '"' +
        (index === 0 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" draggable="false">' :
        '<div class="swipe-card-placeholder">steptown</div>') +
      '<div class="swipe-card-vignette"></div>' +
      '<div class="swipe-card-feedback swipe-card-feedback-pass" aria-hidden="true">SKIP</div>' +
      '<div class="swipe-card-feedback swipe-card-feedback-match" aria-hidden="true">LIKE</div>' +
      '<div class="swipe-card-caption"><h2>' + escapeHtml(product.name || "Steptown menu item") + '</h2>' +
      (caption ? '<div class="swipe-dish-tags">' + caption + '</div>' : '') +
      '</div></article>';
  }).join("");

  if (hint) hint.textContent = "Keep swiping";
}

function updateCartBadge() {
  try {
    const rows = readCartStorage(localStorage, GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS);
    const count = cartItemCount(rows);
    const badge = document.querySelector("#mobile-cart-count");
    if (badge) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count === 0;
    }
  } catch {
    // The cart route still works when browser storage is unavailable.
  }
}

async function syncFavouriteAccount(ids) {
  try {
    const sessionResponse = await fetch("/api/session", { credentials:"same-origin" });
    const session = await sessionResponse.json();
    if (!session.authenticated) return;
    await apiFetch("/api/profile/favourites", { method:"PUT", body:{ product_ids:ids } });
  } catch (error) {
    console.warn("Favourite sync deferred:", error.message);
  }
}

function setProductFavourite(product, liked) {
  if (!product?.id) return [];
  let ids = [];
  try {
    ids = readFavouriteIds();
    const id = String(product.id);
    ids = liked ? [...new Set([...ids, id])] : ids.filter(value => value !== id);
    ids = writeFavouriteIds(ids);
    void syncFavouriteAccount(ids);
  } catch (error) {
    console.warn("This favourite could not be saved:", error);
  }
  return ids;
}

function isProductFavourite(product) {
  try { return readFavouriteIds().includes(String(product?.id || "")); }
  catch { return false; }
}

async function loadProductRatingSummary(product) {
  const productId = String(product?.id || "");
  if (!productId) throw new Error("This menu item has no valid product ID.");
  const response = await fetch("/api/catalog/ratings?product_id=" + encodeURIComponent(productId), {
    credentials:"same-origin",
    headers:{Accept:"application/json"},
    cache:"no-store"
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Product ratings could not be loaded.");
  return {
    rating_count:Number(payload.rating_count || 0),
    average_rating:payload.average_rating == null ? null : Number(payload.average_rating),
    user_rating:payload.user_rating == null ? null : Number(payload.user_rating)
  };
}

function applyProductRatingSummary(summary) {
  activeRatingSummary = {
    rating_count:Number(summary?.rating_count || 0),
    average_rating:summary?.average_rating == null ? null : Number(summary.average_rating),
    user_rating:summary?.user_rating == null ? null : Number(summary.user_rating)
  };
  activeRatingSelection = activeRatingSummary.user_rating || 0;
  const overlay = document.querySelector("#swipe-product-overlay");
  const current = overlay?.querySelector("[data-current-rating]");
  const yourRating = overlay?.querySelector("[data-user-rating]");
  const trigger = overlay?.querySelector("[data-rate-product]");
  if (current) {
    current.textContent = activeRatingSummary.rating_count
      ? activeRatingSummary.average_rating.toFixed(1) + " / 5 · " + activeRatingSummary.rating_count + (activeRatingSummary.rating_count === 1 ? " rating" : " ratings")
      : "No ratings yet";
  }
  if (yourRating) {
    yourRating.hidden = !activeRatingSummary.user_rating;
    yourRating.textContent = activeRatingSummary.user_rating ? "Your rating: " + activeRatingSummary.user_rating + "/5" : "";
  }
  if (trigger) trigger.textContent = activeRatingSummary.user_rating ? "Edit rating" : "Rate";
  syncRatingPickerSelection(activeRatingSelection);
}

function syncRatingPickerSelection(value) {
  const selected = Number(value) || 0;
  const picker = document.querySelector("#swipe-product-overlay [data-rating-picker]");
  if (!picker) return;
  picker.querySelectorAll("[data-set-rating]").forEach(button => {
    const star = Number(button.dataset.setRating);
    button.classList.toggle("is-selected", star <= selected);
    button.textContent = "★";
    button.setAttribute("aria-pressed", String(star === selected));
  });
  const label = picker.querySelector("[data-rating-choice-label]");
  if (label) label.textContent = selected ? selected + "/5 selected" : "Select 1–5 stars";
  const saveButton = picker.querySelector("[data-save-rating]");
  if (saveButton) saveButton.disabled = selected < 1 || selected > 5;
}

function addProductToCart(product) {
  if (!product?.id) return false;
  try {
    const rows = readCartStorage(localStorage, GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS);
    const image = imageFor(product);
    const item = {
      product_id:String(product.id),
      slug:String(product.slug || ""),
      name:String(product.name || "Menu item"),
      description:String(product.description || ""),
      description_1:String(product.description_1 || ""),
      description_2:String(product.description_2 || ""),
      description_3:String(product.description_3 || ""),
      category_name:categoryFor(product),
      price:product.price == null || product.price === "" ? null : Number(product.price),
      price_unit:String(product.price_unit || "unit"),
      price_unit_label:String(product.price_unit_label || product.price_unit || "unit"),
      image_url:image,
      image_urls:Array.isArray(product.image_urls) ? product.image_urls : (image ? [image] : []),
      quantity:1
    };
    const next = addCartItem(rows, item);
    if (!writeCartStorage(localStorage, GUEST_CART_STORAGE_KEY, next)) return false;
    updateCartBadge();
    return true;
  } catch (error) {
    console.warn("The selected product could not be added to the cart:", error);
    return false;
  }
}

function orderProduct(product) {
  const reference = product?.slug || product?.id;
  if (reference) window.location.assign("/order?product=" + encodeURIComponent(reference));
}

function ensureProductOverlay() {
  let overlay = document.querySelector("#swipe-product-overlay");
  if (overlay) return overlay;
  overlay = document.createElement("section");
  overlay.id = "swipe-product-overlay";
  overlay.className = "swipe-product-overlay";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Product details");
  document.body.append(overlay);
  return overlay;
}

function productTagsMarkup(product) {
  const highlights = productHighlights(product);
  return '<span class="swipe-product-tag swipe-product-category-chip">' + escapeHtml(categoryFor(product)) + '</span>' +
    highlights.map(tag => '<span class="swipe-product-tag">' + escapeHtml(tag) + '</span>').join("");
}

function relatedCardMarkup(product) {
  const image = imageFor(product);
  return '<button class="swipe-related-card" type="button" data-related-product="' + escapeHtml(product.id) + '">' +
    '<span class="swipe-related-photo">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy" decoding="async">' : '<span>steptown</span>') +
    '</span><strong>' + escapeHtml(product.name || "Menu item") + '</strong>' +
    '<small>' + escapeHtml(money(product.price)) + '</small></button>';
}

function renderProductDetail(product, liked, related) {
  const overlay = ensureProductOverlay();
  activeProduct = product;
  activeProductLiked = Boolean(liked);
  productCache.set(String(product.id), product);
  const image = imageFor(product);
  activeRatingSummary = {rating_count:0,average_rating:null,user_rating:null};
  activeRatingSelection = 0;
  const relatedMarkup = related.length
    ? related.map(relatedCardMarkup).join("")
    : '<p class="swipe-related-empty">More items in this category will appear here.</p>';
  overlay.innerHTML = '<div class="swipe-product-sheet">' +
    '<div class="swipe-product-hero">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name || "Selected food") + '" decoding="async">' :
        '<div class="swipe-card-placeholder">steptown</div>') +
      '<div class="swipe-product-hero-shade"></div>' +
      '<button class="swipe-product-back" type="button" data-product-back aria-label="Back to swiping"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg></button>' +
    '</div>' +
    '<div class="swipe-product-body">' +
      '<h1>' + escapeHtml(product.name || "Menu item") + '</h1>' +
      '<strong class="swipe-product-price">' + escapeHtml(priceWithUnit(product)) + '</strong>' +
      '<div class="swipe-product-tags">' + productTagsMarkup(product) + '</div>' +
      (product.description ? '<p class="swipe-product-description">' + escapeHtml(product.description) + '</p>' : '') +
      '<div class="swipe-product-info">' +
        '<div><span>Delivery</span><b>Confirm on order</b></div>' +
        '<div class="swipe-product-rating"><span>Rating <button class="swipe-rate-button" type="button" data-rate-product>Rate</button></span>' +
          '<b data-current-rating aria-live="polite">Loading ratings…</b>' +
          '<small class="swipe-your-rating" data-user-rating hidden></small>' +
          '<div class="swipe-rating-picker" data-rating-picker hidden aria-label="Choose your rating">' +
            '<div class="swipe-rating-stars" role="group" aria-label="Select a star rating">' +
              [1,2,3,4,5].map(value => '<button type="button" data-set-rating="' + value + '" aria-pressed="false" aria-label="Rate ' + value + ' out of 5 stars">★</button>').join("") +
            '</div>' +
            '<div class="swipe-rating-picker-actions"><span data-rating-choice-label>Select 1–5 stars</span><button type="button" data-save-rating disabled>Save rating</button></div>' +
            '<p class="swipe-rating-error" data-rating-error role="alert" aria-live="polite"></p>' +
          '</div>' +
        '</div>' +
        '<div><span>Category</span><b>' + escapeHtml(categoryFor(product)) + '</b></div>' +
      '</div>' +
      '<h2>More in ' + escapeHtml(categoryFor(product)) + '</h2>' +
      '<div class="swipe-related-row">' + relatedMarkup + '</div>' +
    '</div>' +
    '<div class="swipe-product-actions">' +
      '<button class="swipe-product-like' + (activeProductLiked ? ' is-liked' : '') + '" type="button" data-detail-like aria-label="Like" aria-pressed="' + activeProductLiked + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>' +
      '</button>' +
      '<button class="swipe-product-buy" type="button" data-detail-buy>Buy it now</button>' +
      '<button class="swipe-product-add" type="button" data-detail-add>Add to cart</button>' +
    '</div>' +
  '</div>';
  overlay.hidden = false;
  document.body.classList.add("swipe-product-open");
  requestAnimationFrame(() => overlay.classList.add("is-open"));
  overlay.querySelector("[data-product-back]")?.focus();
}

async function loadRelatedProducts(product) {
  const id = String(product?.id || "");
  if (!id) return [];
  if (relatedProductsCache.has(id)) return relatedProductsCache.get(id);
  const categorySlug = String(product.category?.slug || product.category_slug || "").trim();
  const params = new URLSearchParams({ limit:"36", offset:"0" });
  if (categorySlug) params.set("category", categorySlug);
  try {
    const response = await fetch("/api/catalog?" + params.toString(), {
      credentials:"same-origin",
      headers:{ Accept:"application/json" },
      cache:"default"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Related items could not be loaded.");
    const fetched = Array.isArray(data.products) ? data.products : [];
    fetched.forEach(item => productCache.set(String(item.id), item));
    const pool = [...allHomeProducts, ...fetched];
    const unique = new Map(pool.map(item => [String(item.id), item]));
    const related = [...unique.values()].filter(item =>
      String(item.id) !== id && categoryFor(item).toLowerCase() === categoryFor(product).toLowerCase()
    );
    relatedProductsCache.set(id, related);
    return related;
  } catch (error) {
    console.warn("Related menu items could not be loaded:", error.message);
    const related = allHomeProducts.filter(item =>
      String(item.id) !== id && categoryFor(item).toLowerCase() === categoryFor(product).toLowerCase()
    );
    relatedProductsCache.set(id, related);
    return related;
  }
}

async function openProductDetail(product, liked) {
  const alreadyLiked = liked === true || isProductFavourite(product);
  if (liked === true) setProductFavourite(product, true);
  const firstRelated = allHomeProducts.filter(item =>
    String(item.id) !== String(product.id) && categoryFor(item).toLowerCase() === categoryFor(product).toLowerCase()
  );
  renderProductDetail(product, alreadyLiked, firstRelated);
  const [related, ratings] = await Promise.all([
    loadRelatedProducts(product),
    loadProductRatingSummary(product).catch(error => ({loadError:error.message,rating_count:0,average_rating:null,user_rating:null}))
  ]);
  if (activeProduct && String(activeProduct.id) === String(product.id)) {
    const overlay = document.querySelector("#swipe-product-overlay");
    if (overlay) {
      const row = overlay.querySelector(".swipe-related-row");
      if (row) row.innerHTML = related.length ? related.map(relatedCardMarkup).join("") : '<p class="swipe-related-empty">More items in this category will appear here.</p>';
      applyProductRatingSummary(ratings);
      const ratingError = overlay.querySelector("[data-rating-error]");
      if (ratingError && ratings.loadError) ratingError.textContent = ratings.loadError;
    }
  }
}

function closeProductDetail() {
  const overlay = document.querySelector("#swipe-product-overlay");
  if (!overlay || !overlay.classList.contains("is-open")) return;
  overlay.classList.remove("is-open");
  window.setTimeout(() => {
    if (overlay.classList.contains("is-open")) return;
    overlay.hidden = true;
    document.body.classList.remove("swipe-product-open");
    activeProduct = null;
  }, 360);
}

function removeTopProduct(direction) {
  if (swipeBusy || !visibleHomeProducts.length) return;
  const product = visibleHomeProducts[0];
  const card = deck?.querySelector(".swipe-card--top");
  swipeBusy = true;
  if (card) {
    card.classList.add(direction === "like" ? "swipe-card-leave-right" : "swipe-card-leave-left");
    card.setAttribute("aria-hidden", "true");
  }
  window.setTimeout(() => {
    visibleHomeProducts = [...visibleHomeProducts.slice(1), product];
    renderDeck();
    swipeBusy = false;
    if (direction === "like") void openProductDetail(product, true);
  }, SWIPE_EXIT_MS);
}

function bindSwipeGestures() {
  if (!deck) return;
  let gesture = null;

  const setStackProgress = progress => {
    const layer1 = deck.querySelector(".swipe-card--layer-1");
    const layer2 = deck.querySelector(".swipe-card--layer-2");
    if (layer1) {
      layer1.style.width = (93 + 7 * progress).toFixed(2) + "%";
      layer1.style.top = (18 * (1 - progress)).toFixed(2) + "px";
      layer1.style.transform = "translateX(-50%)";
    }
    if (layer2) {
      layer2.style.width = (86 + 7 * progress).toFixed(2) + "%";
      layer2.style.top = (36 - 18 * progress).toFixed(2) + "px";
      layer2.style.transform = "translateX(-50%)";
    }
  };

  const resetStackProgress = () => {
    deck.querySelectorAll(".swipe-card--layer-1, .swipe-card--layer-2").forEach(card => {
      card.style.removeProperty("width");
      card.style.removeProperty("top");
      card.style.removeProperty("transform");
    });
  };

  const resetCardDrag = card => {
    if (!card) return;
    card.style.removeProperty("--swipe-dx");
    card.style.removeProperty("--swipe-dy");
    card.style.removeProperty("--swipe-rotation");
    card.style.removeProperty("--swipe-feedback-opacity");
    card.querySelectorAll(".swipe-card-feedback").forEach(node => {
      node.classList.remove("is-visible");
    });
  };

  deck.addEventListener("pointerdown", event => {
    const card = event.target.closest(".swipe-card--top");
    if (!card || event.target.closest("a,button")) return;
    gesture = {
      card,
      pointerId:event.pointerId,
      startX:event.clientX,
      startY:event.clientY,
      dx:0,
      dy:0,
      horizontal:false
    };
    card.setPointerCapture?.(event.pointerId);
  });

  deck.addEventListener("pointermove", event => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    gesture.dx = event.clientX - gesture.startX;
    gesture.dy = event.clientY - gesture.startY;
    if (gesture.horizontal || (Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15)) {
      gesture.horizontal = true;
      event.preventDefault();
      gesture.card.classList.add("is-dragging");

      const rotation = Math.max(-22, Math.min(22, gesture.dx * .055));
      gesture.card.style.setProperty("--swipe-dx", gesture.dx + "px");
      gesture.card.style.setProperty("--swipe-dy", (gesture.dy * .12) + "px");
      gesture.card.style.setProperty("--swipe-rotation", rotation.toFixed(2) + "deg");

      const absoluteDelta = Math.abs(gesture.dx);
      const progress = Math.min(1, absoluteDelta / 140);
      const feedbackOpacity = Math.max(0, Math.min(1, (absoluteDelta - 30) / 80));
      const pass = gesture.card.querySelector(".swipe-card-feedback-pass");
      const like = gesture.card.querySelector(".swipe-card-feedback-match");

      gesture.card.style.setProperty("--swipe-feedback-opacity", feedbackOpacity.toFixed(3));
      if (pass) pass.classList.toggle("is-visible", gesture.dx < -30);
      if (like) like.classList.toggle("is-visible", gesture.dx > 30);
      setStackProgress(progress);
    }
  });

  const finish = (cancelled = false) => {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    current.card.classList.remove("is-dragging");

    if (!cancelled && current.horizontal && current.dx >= SWIPE_THRESHOLD) {
      setStackProgress(1);
      removeTopProduct("like");
    } else if (!cancelled && current.horizontal && current.dx <= -SWIPE_THRESHOLD) {
      setStackProgress(1);
      removeTopProduct("pass");
    } else {
      resetStackProgress();
      resetCardDrag(current.card);
    }
  };

  deck.addEventListener("pointerup", () => finish(false));
  deck.addEventListener("pointercancel", () => finish(true));
}

function dockRouteForPath() {
  if (path === "/") return "home";
  if (path.startsWith("/categories")) return "categories";
  if (path.startsWith("/cart")) return "cart";
  if (path.startsWith("/profile") || path.startsWith("/account") || ["/login", "/register"].includes(path)) return "profile";
  return "";
}

function setDockActive(route) {
  if (!mobileDock) return;
  mobileDock.querySelectorAll("[data-dock-route], .mobile-dock-search").forEach(item => {
    const itemRoute = item.dataset.dockRoute || (item.classList.contains("mobile-dock-search") ? "search" : "");
    const active = itemRoute === route;
    item.classList.toggle("dock-active", active);
    if (itemRoute === "search") item.setAttribute("aria-pressed", String(active));
    else if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
}

function openSearch() {
  if (!searchPanel || !searchInput) return;
  searchPanel.hidden = false;
  searchPanel.classList.add("is-open");
  document.body.classList.add("search-panel-open");
  setDockActive("search");
  window.setTimeout(() => searchInput.focus(), 20);
}

function closeSearch() {
  if (!searchPanel) return;
  searchPanel.classList.remove("is-open");
  document.body.classList.remove("search-panel-open");
  setDockActive(dockRouteForPath());
  window.setTimeout(() => { searchPanel.hidden = true; }, 180);
}

function syncCategorySearch(value) {
  if (!menuSearchInput) return;
  menuSearchInput.value = value;
  menuSearchInput.dispatchEvent(new Event("input", { bubbles:true }));
}

async function loadHomeMenu() {
  if (!deck) return;
  try {
    const response = await fetch("/api/catalog?limit=36&offset=0&featured=true", {
      credentials:"same-origin",
      headers:{ Accept:"application/json" },
      cache:"default"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The menu could not be loaded.");
    allHomeProducts = Array.isArray(data.products) ? data.products : [];
    allHomeProducts.forEach(product => productCache.set(String(product.id), product));
    visibleHomeProducts = filteredProducts();
    renderDeck();
  } catch (error) {
    console.error("Steptown swipe menu failed:", error);
    deck.innerHTML = '<div class="swipe-empty"><span aria-hidden="true">!</span><strong>We could not load featured picks.</strong><p>Check your connection and try the categories page instead.</p><a href="/categories">Browse categories</a></div>';
  }
}

categoryToggle?.addEventListener("click", event => {
  event.stopPropagation();
  setCategoryMenu(categoryMenu?.hidden !== false);
});
categoryMenu?.addEventListener("click", event => {
  const button = event.target.closest("[data-home-category]");
  if (!button) return;
  activeCategory = CATEGORIES.includes(button.dataset.homeCategory) ? button.dataset.homeCategory : "All";
  syncCategoryMenuSelection();
  setCategoryMenu(false);
  visibleHomeProducts = filteredProducts();
  renderDeck();
});

document.querySelectorAll("[data-open-search]").forEach(button => button.addEventListener("click", openSearch));
document.querySelectorAll("[data-close-search]").forEach(button => button.addEventListener("click", closeSearch));
searchPanel?.addEventListener("click", event => {
  if (event.target === searchPanel) closeSearch();
});

searchInput?.addEventListener("input", () => {
  if (path === "/") {
    filterHomeProducts(searchInput.value);
  } else if (path === "/categories" || path.startsWith("/categories/")) {
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => syncCategorySearch(searchInput.value), 80);
  }
});

searchForm?.addEventListener("submit", event => {
  event.preventDefault();
  const value = String(searchInput?.value || "").trim();
  closeSearch();
  if (!value) return;
  if (path === "/") filterHomeProducts(value);
  else if (path === "/categories" || path.startsWith("/categories/")) syncCategorySearch(value);
  else window.location.assign("/categories?q=" + encodeURIComponent(value));
});

window.addEventListener("steptown:open-product-detail", event => {
  const product = event.detail?.product;
  if (!product?.id) return;
  productCache.set(String(product.id), product);
  void openProductDetail(product, event.detail?.liked === true);
});

document.addEventListener("click", event => {
  if (categoryControl && !categoryControl.contains(event.target)) setCategoryMenu(false);

  if (event.target.closest("[data-product-back]")) { closeProductDetail(); return; }
  if (event.target.closest("[data-detail-like]") && activeProduct) {
    activeProductLiked = !activeProductLiked;
    setProductFavourite(activeProduct, activeProductLiked);
    const button = event.target.closest("[data-detail-like]");
    button.classList.toggle("is-liked", activeProductLiked);
    button.setAttribute("aria-pressed", String(activeProductLiked));
    button.setAttribute("aria-label", activeProductLiked ? "Unlike" : "Like");
    return;
  }
  if (event.target.closest("[data-rate-product]") && activeProduct) {
    const picker = document.querySelector("#swipe-product-overlay [data-rating-picker]");
    if (picker) {
      picker.hidden = !picker.hidden;
      if (!picker.hidden) syncRatingPickerSelection(activeRatingSelection);
    }
    return;
  }
  const ratingChoice = event.target.closest("[data-set-rating]");
  if (ratingChoice && activeProduct) {
    activeRatingSelection = Number(ratingChoice.dataset.setRating);
    syncRatingPickerSelection(activeRatingSelection);
    return;
  }
  if (event.target.closest("[data-save-rating]") && activeProduct) {
    const rating = activeRatingSelection;
    const button = event.target.closest("[data-save-rating]");
    const error = document.querySelector("#swipe-product-overlay [data-rating-error]");
    if (error) error.textContent = "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
    button.disabled = true;
    button.textContent = "Saving…";
    void (async () => {
      try {
        const response = await apiFetch("/api/catalog/rating", {
          method:"POST",
          body:{product_id:activeProduct.id,rating}
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 401) {
            if (error) error.innerHTML = 'Sign in to rate this item. <a href="/login?next=%2F">Sign in</a>';
          } else if (error) {
            error.textContent = payload.error || "Your rating could not be saved.";
          }
          return;
        }
        applyProductRatingSummary(payload);
        const picker = document.querySelector("#swipe-product-overlay [data-rating-picker]");
        if (picker) picker.hidden = true;
      } catch (cause) {
        if (error) error.textContent = cause.message || "Your rating could not be saved.";
      } finally {
        if (button.isConnected) {
          button.textContent = "Save rating";
          button.disabled = activeRatingSelection < 1 || activeRatingSelection > 5;
        }
      }
    })();
    return;
  }
  if (event.target.closest("[data-detail-buy]") && activeProduct) { orderProduct(activeProduct); return; }
  if (event.target.closest("[data-detail-add]") && activeProduct) {
    const button = event.target.closest("[data-detail-add]");
    if (addProductToCart(activeProduct)) {
      button.textContent = "Added to cart";
      button.disabled = true;
    } else button.textContent = "Try again";
    return;
  }
  const relatedButton = event.target.closest("[data-related-product]");
  if (relatedButton) {
    const next = productCache.get(String(relatedButton.dataset.relatedProduct));
    if (next) void openProductDetail(next, isProductFavourite(next));
    return;
  }
  if (event.target.closest("[data-swipe-pass]")) { removeTopProduct("pass"); return; }
  if (event.target.closest("[data-swipe-match]")) { removeTopProduct("like"); }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeSearch();
    setCategoryMenu(false);
    closeProductDetail();
    return;
  }
  if (path !== "/" || activeProduct || event.target.closest("input,textarea,select,[contenteditable=true]")) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); removeTopProduct("pass"); }
  if (event.key === "ArrowRight") { event.preventDefault(); removeTopProduct("like"); }
});

if (path === "/gallery") {
  window.location.replace("/categories");
} else if (path === "/") {
  document.body.classList.add("route-swipe-home");
  setDockActive("home");
  bindSwipeGestures();
  syncCategoryMenuSelection();
  void loadHomeMenu();
}

updateCartBadge();
