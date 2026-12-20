import { GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS } from "./cart-config.js";
import { cartItemCount, readCartStorage } from "./cart-state.js";

(() => {
  if (!window.matchMedia("(min-width:1024px)").matches) return;

  const form = document.querySelector("#desktop-header-search");
  const input = document.querySelector("#desktop-header-search-input");
  const currentQuery = new URLSearchParams(window.location.search).get("q") || "";
  if (input && currentQuery) input.value = currentQuery;

  form?.addEventListener("submit", event => {
    event.preventDefault();
    const query = String(input?.value || "").trim();
    window.location.assign(query ? "/categories?q=" + encodeURIComponent(query) : "/categories");
  });

  const badge = document.querySelector("#header-cart-count");
  const syncBadge = () => {
    if (!badge) return;
    try {
      const items = readCartStorage(window.localStorage, GUEST_CART_STORAGE_KEY, LEGACY_GUEST_CART_STORAGE_KEYS);
      const count = cartItemCount(items);
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count === 0;
    } catch (error) {
      console.warn("Desktop cart badge could not be refreshed:", error);
    }
  };
  syncBadge();
  window.addEventListener("storage", syncBadge);
})();
