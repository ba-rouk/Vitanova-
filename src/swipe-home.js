import { GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS } from "./cart-config.js";
import { addCartItem, cartItemCount, readCartStorage, writeCartStorage } from "./cart-state.js";

const path = window.location.pathname.replace(/\/+$/, "") || "/";
const searchPanel = document.querySelector("#quick-search-panel");
const searchForm = document.querySelector("#quick-search-form");
const searchInput = document.querySelector("#quick-search-input");
const menuSearchInput = document.querySelector("#menu-search");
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
  return String(product?.category_name || product?.category?.name || "Steptown menu");
}

function money(value) {
  if (value == null || value === "") return "Price on request";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-RW", { style:"currency", currency:"RWF", maximumFractionDigits:0 }).format(amount)
    : "Price on request";
}

function productHighlights(product) {
  return [product?.description_1, product?.description_2, product?.description_3]
    .map(value => String(value || "").trim()).filter(Boolean).slice(0, 3);
}

let allHomeProducts = [];
let visibleHomeProducts = [];
let activeMatch = null;
let swipeBusy = false;
let searchTimer = null;

const deck = document.querySelector("#swipe-deck");
const controls = document.querySelector("#swipe-controls");
const hint = document.querySelector("#swipe-home-hint");

function renderDeck() {
  if (!deck) return;
  if (!visibleHomeProducts.length) {
    deck.innerHTML = '<div class="swipe-empty"><span aria-hidden="true">✦</span><strong>' +
      (allHomeProducts.length ? "No menu items match that search." : "Steptown’s featured picks are being prepared.") +
      '</strong><p>' + (allHomeProducts.length ? "Try another search or explore all categories." : "Please check back soon, or browse the menu categories.") +
      '</p><a href="/categories">Explore categories <span aria-hidden="true">↗</span></a></div>';
    if (controls) controls.hidden = true;
    if (hint) hint.textContent = "Your next favourite is only a swipe away";
    return;
  }

  const cards = visibleHomeProducts.slice(0, 3);
  deck.innerHTML = cards.map((product, index) => {
    const image = imageFor(product);
    const highlights = productHighlights(product);
    const caption = highlights.map(value => '<span class="swipe-dish-tag">' + escapeHtml(value) + '</span>').join("");
    const price = money(product.price);
    const className = index === 0 ? "swipe-card--top" : "swipe-card--layer-" + index;
    return '<article class="swipe-card ' + className + '" data-swipe-card="' + escapeHtml(product.id) + '"' +
      ' aria-label="' + escapeHtml(product.name || "Menu item") + '">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name || "Steptown menu item") + '"' +
        (index === 0 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"') + ' decoding="async" draggable="false">' :
        '<div class="swipe-card-placeholder">STEPTOWN</div>') +
      '<div class="swipe-card-vignette"></div>' +
      '<div class="swipe-card-topline"><span>' + escapeHtml(categoryFor(product)) + '</span><b>' + escapeHtml(price) + '</b></div>' +
      '<div class="swipe-card-feedback swipe-card-feedback-pass" aria-hidden="true">×</div>' +
      '<div class="swipe-card-feedback swipe-card-feedback-match" aria-hidden="true">♥</div>' +
      '<div class="swipe-card-caption"><h2>' + escapeHtml(product.name || "Steptown menu item") + '</h2>' +
      (product.description ? '<p>' + escapeHtml(product.description) + '</p>' : '') +
      (caption ? '<div class="swipe-dish-tags">' + caption + '</div>' : '') +
      '</div></article>';
  }).join("");

  if (controls) controls.hidden = false;
  if (hint) hint.textContent = visibleHomeProducts.length > 1
    ? visibleHomeProducts.length + " delicious finds left to discover"
    : "One more swipe to discover your next favourite";
}

function closeMatchOverlay() {
  const overlay = document.querySelector("#swipe-match-overlay");
  if (!overlay) return;
  overlay.classList.remove("is-open");
  overlay.setAttribute("aria-hidden", "true");
  window.setTimeout(() => {
    if (!overlay.classList.contains("is-open")) overlay.hidden = true;
  }, 260);
  activeMatch = null;
}

function openMatchOverlay(product) {
  activeMatch = product;
  let overlay = document.querySelector("#swipe-match-overlay");
  if (!overlay) {
    overlay = document.createElement("section");
    overlay.id = "swipe-match-overlay";
    overlay.className = "swipe-match-overlay";
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "swipe-match-title");
    document.body.append(overlay);
  }
  const image = imageFor(product);
  const highlights = productHighlights(product);
  overlay.innerHTML = '<div class="swipe-match-panel">' +
    '<div class="swipe-match-top"><span>STEPTOWN · YOUR NEXT ORDER</span>' +
    '<button type="button" class="swipe-match-close" data-match-close aria-label="Close match">×</button></div>' +
    '<div class="swipe-match-heading"><p>IT’S A MATCH</p><h2 id="swipe-match-title">That looks delicious<span>♥</span></h2></div>' +
    '<div class="swipe-match-hero">' +
    (image ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name || "Selected menu item") + '">' : '<div class="swipe-card-placeholder">STEPTOWN</div>') +
    '<span class="swipe-match-emoji swipe-match-emoji-one">✦</span><span class="swipe-match-emoji swipe-match-emoji-two">♥</span></div>' +
    '<div class="swipe-match-copy"><span>' + escapeHtml(categoryFor(product)) + '</span><h3>' + escapeHtml(product.name || "Steptown menu item") + '</h3>' +
    (product.description ? '<p>' + escapeHtml(product.description) + '</p>' : '') +
    (highlights.length ? '<ul class="product-highlights">' + highlights.map(value => '<li>' + escapeHtml(value) + '</li>').join("") + '</ul>' : '') +
    '<strong class="swipe-match-price">' + escapeHtml(money(product.price)) + (product.price == null ? "" : ' per ' + escapeHtml(product.price_unit_label || product.price_unit || "unit")) + '</strong></div>' +
    '<div class="swipe-match-actions"><button type="button" class="swipe-match-add" data-match-add>Add to cart</button>' +
    '<button type="button" class="swipe-match-order" data-match-order>Order now <span aria-hidden="true">↗</span></button></div>' +
    '<p class="swipe-match-note">Steptown will confirm availability and final pricing before accepting your order.</p></div>';

  overlay.hidden = false;
  overlay.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => overlay.classList.add("is-open"));
  overlay.querySelector("[data-match-close]")?.focus();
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
    // Cart navigation remains available if browser storage is blocked.
  }
}

function addMatchedProduct(product) {
  if (!product?.id) return false;
  try {
    const rows = readCartStorage(localStorage, GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS);
    const image = imageFor(product);
    const item = {
      product_id: String(product.id),
      slug: String(product.slug || ""),
      name: String(product.name || "Menu item"),
      description: String(product.description || ""),
      description_1: String(product.description_1 || ""),
      description_2: String(product.description_2 || ""),
      description_3: String(product.description_3 || ""),
      category_name: categoryFor(product),
      price: product.price == null || product.price === "" ? null : Number(product.price),
      price_unit: String(product.price_unit || "unit"),
      price_unit_label: String(product.price_unit_label || product.price_unit || "unit"),
      image_url: image,
      image_urls: Array.isArray(product.image_urls) ? product.image_urls : (image ? [image] : []),
      quantity: 1
    };
    const next = addCartItem(rows, item);
    if (!writeCartStorage(localStorage, GUEST_CART_STORAGE_KEY, next)) return false;
    updateCartBadge();
    const button = document.querySelector("[data-match-add]");
    if (button) {
      button.textContent = "Added to cart";
      button.disabled = true;
    }
    return true;
  } catch (error) {
    console.warn("The selected product could not be added to the cart:", error);
    return false;
  }
}

function orderProduct(product) {
  const reference = product?.slug || product?.id;
  if (!reference) return;
  window.location.assign("/order?product=" + encodeURIComponent(reference));
}

function removeTopProduct(direction) {
  if (swipeBusy || !visibleHomeProducts.length) return;
  const product = visibleHomeProducts[0];
  const card = deck?.querySelector(".swipe-card--top");
  swipeBusy = true;
  if (card) {
    card.classList.add(direction === "match" ? "swipe-card-leave-right" : "swipe-card-leave-left");
  }
  window.setTimeout(() => {
    visibleHomeProducts = visibleHomeProducts.filter(item => String(item.id) !== String(product.id));
    renderDeck();
    swipeBusy = false;
    if (direction === "match") openMatchOverlay(product);
  }, 230);
}

function bindSwipeGestures() {
  if (!deck) return;
  let gesture = null;

  deck.addEventListener("pointerdown", event => {
    const card = event.target.closest(".swipe-card--top");
    if (!card || event.target.closest("a,button")) return;
    gesture = { card, startX:event.clientX, startY:event.clientY, dx:0, dy:0, horizontal:false };
    card.setPointerCapture?.(event.pointerId);
  });

  deck.addEventListener("pointermove", event => {
    if (!gesture) return;
    gesture.dx = event.clientX - gesture.startX;
    gesture.dy = event.clientY - gesture.startY;
    if (Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15) {
      gesture.horizontal = true;
      gesture.card.classList.add("is-dragging");
      const rotation = Math.max(-14, Math.min(14, gesture.dx / 18));
      gesture.card.style.transform = "translate3d(" + gesture.dx + "px, " + (gesture.dy * .12) + "px, 0) rotate(" + rotation + "deg)";
      const pass = gesture.card.querySelector(".swipe-card-feedback-pass");
      const match = gesture.card.querySelector(".swipe-card-feedback-match");
      if (pass) pass.classList.toggle("is-visible", gesture.dx < -18);
      if (match) match.classList.toggle("is-visible", gesture.dx > 18);
    }
  });

  const finish = () => {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    current.card.classList.remove("is-dragging");
    if (current.horizontal && current.dx > 84) removeTopProduct("match");
    else if (current.horizontal && current.dx < -84) removeTopProduct("pass");
    else {
      current.card.style.transform = "";
      current.card.querySelectorAll(".swipe-card-feedback").forEach(node => node.classList.remove("is-visible"));
    }
  };
  deck.addEventListener("pointerup", finish);
  deck.addEventListener("pointercancel", finish);
}

function filterHomeProducts(value) {
  const query = String(value || "").trim().toLowerCase();
  visibleHomeProducts = allHomeProducts.filter(product => {
    const terms = [product.name, product.description, product.description_1, product.description_2,
      product.description_3, categoryFor(product)].filter(Boolean).join(" ").toLowerCase();
    return !query || terms.includes(query);
  });
  renderDeck();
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
    visibleHomeProducts = [...allHomeProducts];
    if (!allHomeProducts.length && deck) {
      deck.innerHTML = '<div class="swipe-empty"><span aria-hidden="true">✦</span><strong>Steptown’s featured picks are being prepared.</strong><p>Please check back soon or explore all categories.</p><a href="https://wa.me/250793607387">Message Steptown</a></div>';
    } else {
      renderDeck();
    }
  } catch (error) {
    console.error("Steptown swipe menu failed:", error);
    deck.innerHTML = '<div class="swipe-empty"><span aria-hidden="true">!</span><strong>We could not load the menu.</strong><p>Check your connection and try the categories page instead.</p><a href="/categories">Browse categories</a></div>';
    if (controls) controls.hidden = true;
  }
}

function openSearch() {
  if (!searchPanel || !searchInput) return;
  searchPanel.hidden = false;
  searchPanel.classList.add("is-open");
  document.body.classList.add("search-panel-open");
  window.setTimeout(() => searchInput.focus(), 20);
}

function closeSearch() {
  if (!searchPanel) return;
  searchPanel.classList.remove("is-open");
  document.body.classList.remove("search-panel-open");
  window.setTimeout(() => { searchPanel.hidden = true; }, 180);
}

function syncCategorySearch(value) {
  if (!menuSearchInput) return;
  menuSearchInput.value = value;
  menuSearchInput.dispatchEvent(new Event("input", { bubbles:true }));
}

document.querySelectorAll("[data-open-search]").forEach(button => button.addEventListener("click", openSearch));
document.querySelectorAll("[data-close-search]").forEach(button => button.addEventListener("click", closeSearch));
searchPanel?.addEventListener("click", event => {
  if (event.target === searchPanel) closeSearch();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeSearch();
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
  if (path === "/") {
    filterHomeProducts(value);
  } else if (path === "/categories" || path.startsWith("/categories/")) {
    syncCategorySearch(value);
  } else {
    window.location.assign("/categories?q=" + encodeURIComponent(value));
  }
});

document.addEventListener("click", event => {
  const close = event.target.closest("[data-match-close]");
  if (close) { closeMatchOverlay(); return; }
  const add = event.target.closest("[data-match-add]");
  if (add && activeMatch) {
    if (!addMatchedProduct(activeMatch)) add.textContent = "Could not add — try again";
    return;
  }
  const order = event.target.closest("[data-match-order]");
  if (order && activeMatch) { orderProduct(activeMatch); return; }
  const pass = event.target.closest("[data-swipe-pass]");
  if (pass) { removeTopProduct("pass"); return; }
  const match = event.target.closest("[data-swipe-match]");
  if (match) { removeTopProduct("match"); }
});

if (path === "/gallery") {
  window.location.replace("/categories");
} else if (path === "/") {
  document.body.classList.add("route-swipe-home");
  bindSwipeGestures();
  void loadHomeMenu();
}

updateCartBadge();
