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
  if (searchInput && initialSearch) searchInput.value = initialSearch;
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
  const routeSearch = document.querySelector(".storefront-hero .menu-search");
  if ((categoryRoute || productDetailRoute) && routeSearchMount && routeSearch) routeSearchMount.append(routeSearch);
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
    if (!categoryFilterRow || !categoryShowcase || !categoryRoute) return;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      categoryShowcase.insertAdjacentElement("afterend", categoryFilterRow);
    } else {
      categoryShowcase.insertAdjacentElement("beforebegin", categoryFilterRow);
    }
  }

  function renderCategoryFilters() {
    if (!categoryFilterRow || !categoryRoute) return;
    const all = '<a class="thumb-pill' + (selectedCategory === "all" ? " active" : "") + '" href="/categories"' +
      (selectedCategory === "all" ? ' aria-current="page"' : "") + '><span class="thumb-pill-fallback">✦</span><span>All</span></a>';
    const links = categories.map((category) => {
      const active = category.id === selectedCategory;
      const image = safeImageUrl(category.cover_image_url);
      return '<a class="thumb-pill' + (active ? " active" : "") + '" href="/categories/' + encodeURIComponent(categorySlugFor(category)) + '"' +
        (active ? ' aria-current="page"' : "") + '>' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy">' : '<span class="thumb-pill-fallback">✦</span>') +
        '<span>' + escapeHtml(normalizeCategoryLabel(category.name)) + '</span></a>';
    }).join("");
    categoryFilterRow.innerHTML = all + links;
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

  function syncFeaturedProductCardVisibility() {
    // The featured desktop slides are a separate hero; the complete product
    // catalogue remains available below and must never hide carousel products.
    productGrid?.querySelectorAll("[data-product-id]").forEach(card => {
      card.hidden = false;
    });
  }

  let showcaseHoverPaused = false;
  let showcaseAnimating = false;

  function advanceShowcase() {
    if (document.hidden || showcaseHoverPaused || showcaseAnimating || showcaseItems.length < 2) return;
    showcaseAnimating = true;
    categoryShowcase.classList.add("is-transitioning");
    window.setTimeout(() => {
      showcaseIndex = (showcaseIndex + 1) % showcaseItems.length;
      renderCategoryPhotoShowcase(showcaseItems, true);
      syncFeaturedProductCardVisibility();
      window.requestAnimationFrame(() => {
        categoryShowcase.classList.remove("is-transitioning");
        showcaseAnimating = false;
      });
    }, 260);
  }

  function startShowcaseRotation() {
    if (showcaseTimer) window.clearInterval(showcaseTimer);
    showcaseTimer = null;
    if (window.matchMedia("(min-width: 1024px)").matches &&
        showcaseItems.length > 1 && !showcaseHoverPaused) {
      showcaseTimer = window.setInterval(advanceShowcase, 3000);
    }
  }

  function renderCategoryPhotoShowcase(items, preserveIndex = false) {
    if (!categoryShowcase || !categoryRoute || pathname === "/product") return "";
    if (!items.length) {
      showcaseItems = [];
      categoryShowcase.innerHTML = "";
      return "";
    }

    const favourites = new Set(savedFavourites().map(String));
    const desktopShowcase = window.matchMedia("(min-width: 1024px)").matches;
    if (!preserveIndex) {
      if (desktopShowcase && !categorySlug) {
        // Desktop hero slides are the first available product from each active
        // database category, in the database's own category ordering.
        const allProducts = [...items, ...products];
        const uniqueProducts = new Map(allProducts.map(item => [String(item.id), item]));
        showcaseItems = categories
          .map(category => [...uniqueProducts.values()].find(item =>
            String(item.category_id) === String(category.id)
          ))
          .filter(Boolean)
          .slice(0, 3);
      } else {
        // Keep the 0e7d3e9 mobile category hero unchanged: one static large
        // item at the top, preferring the customer's saved favourite.
        const mostLiked = items.find(item => favourites.has(String(item.id)));
        showcaseItems = [mostLiked || items[0]];
      }
      if (!showcaseItems.length) showcaseItems = [items[0]];
      showcaseIndex = 0;
    }

    const featured = showcaseItems[showcaseIndex % showcaseItems.length];
    const first = Array.isArray(featured.images) ? featured.images[0] : null;
    const image = safeImageUrl(featured.image_url || featured.image_urls?.[0] ||
      (typeof first === "string" ? first : first?.url));
    const href = "/product/" + encodeURIComponent(slugFor(featured));
    const title = escapeHtml(featured.name || "Menu favourite");
    const category = categoryName(featured.category_id, featured.category?.name || featured.category_name || "Steptown");
    const description = String(featured.description || [
      featured.description_1, featured.description_2, featured.description_3
    ].filter(Boolean).join(" · ") || "Made with care by Steptown.").trim();
    const highlights = [featured.description_1, featured.description_2, featured.description_3]
      .map(value => String(value || "").trim()).filter(Boolean).slice(0, 3);
    const price = featured.price == null || featured.price === ""
      ? "Price on request"
      : money(featured.price) + " per " + String(featured.price_unit_label || featured.price_unit || "unit");
    const isMostLiked = favourites.has(String(featured.id));

    categoryShowcase.classList.add("category-photo-showcase");
    categoryShowcase.setAttribute("aria-label", desktopShowcase && !categorySlug
      ? "Featured products from Catering, Barbecue and Cake"
      : "Most-liked Steptown product");

    if (desktopShowcase && !categorySlug) {
      const dots = showcaseItems.map((item, index) =>
        '<button type="button" class="category-featured-dot' + (index === showcaseIndex ? ' is-active' : '') +
        '" data-category-featured-dot="' + index + '" aria-label="Show featured item ' + (index + 1) +
        '" aria-pressed="' + (index === showcaseIndex) + '"></button>'
      ).join("");
      categoryShowcase.innerHTML =
        '<article class="category-photo-featured category-photo-featured-desktop">' +
          '<a class="category-photo-featured-image" href="' + href + '" aria-label="View ' + title + '">' +
            (image
              ? '<img src="' + escapeHtml(image) + '" alt="' + title + '" loading="eager" fetchpriority="high" decoding="async">'
              : '<span class="category-photo-placeholder">steptown</span>') +
            '<span class="category-photo-shade"></span>' +
          '</a>' +
          '<div class="category-featured-info">' +
            '<span class="category-featured-pill">' + escapeHtml(category) + '</span>' +
            '<a href="' + href + '" class="category-featured-title">' + title + '</a>' +
            '<strong class="category-featured-price">' + escapeHtml(price) + '</strong>' +
          '</div>' +
          '<div class="category-featured-dots" role="group" aria-label="Featured products">' + dots + '</div>' +
        '</article>';
      return String(featured.id);
    }

    // Mobile markup and interaction are intentionally kept at the 0e7d3e9
    // layout: one featured product with the existing favourite and quick-add.
    categoryShowcase.innerHTML =
      '<article class="category-photo-featured">' +
        '<a class="category-photo-featured-image" href="' + href + '" aria-label="View ' + title + '">' +
          (image
            ? '<img src="' + escapeHtml(image) + '" alt="' + title + '" loading="eager" fetchpriority="high" decoding="async">'
            : '<span class="category-photo-placeholder">steptown</span>') +
          '<span class="category-photo-shade"></span>' +
        '</a>' +
        '<span class="category-photo-badge">' + (isMostLiked ? "YOUR MOST-LIKED PICK" : "FEATURED PICK") + '</span>' +
        '<button class="category-featured-favourite' + (isMostLiked ? " is-saved" : "") + '" type="button"' +
          ' data-category-featured-favourite="' + escapeHtml(featured.id) + '"' +
          ' aria-label="' + (isMostLiked ? "Remove from" : "Add to") + ' favourites" aria-pressed="' + isMostLiked + '">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.7Z"></path></svg>' +
        '</button>' +
        '<div class="category-featured-info">' +
          '<div class="category-featured-copy">' +
            '<a href="' + href + '" class="category-featured-title">' + title + '</a>' +
            '<p class="category-featured-subtitle">' + escapeHtml(category + " · Featured menu pick") + '</p>' +
            '<p class="category-featured-description">' + escapeHtml(description) + '</p>' +
            (highlights.length
              ? '<div class="category-featured-tags">' + highlights.map(value => '<span>' + escapeHtml(value) + '</span>').join("") + '</div>'
              : '') +
          '</div>' +
          '<div class="category-featured-purchase">' +
            '<strong class="category-featured-price">' + escapeHtml(price) + '</strong>' +
            '<button class="category-featured-add" type="button" data-category-featured-add="' + escapeHtml(featured.id) + '">' +
              '<span aria-hidden="true">+</span> Add' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>';

    return String(featured.id);
  }

  categoryShowcase.addEventListener("mouseenter", () => {
    showcaseHoverPaused = true;
    if (showcaseTimer) window.clearInterval(showcaseTimer);
    showcaseTimer = null;
  });
  categoryShowcase.addEventListener("mouseleave", () => {
    showcaseHoverPaused = false;
    startShowcaseRotation();
  });

    function renderProducts() {
    const productRoute = pathname.startsWith("/product/");
    const productSlug = productRoute ? pathname.split("/").filter(Boolean).at(-1) : "";
    let filtered = visibleProducts();
    if (productRoute) filtered = products.filter(product => slugFor(product) === productSlug || product.id === productSlug);
    const featuredCategoryProductId = categoryRoute && !productRoute
      ? renderCategoryPhotoShowcase(filtered)
      : "";
    if (categoryRoute && !productRoute) startShowcaseRotation();
    const selected = categories.find(category => category.id === selectedCategory);
    if (productHeading) productHeading.textContent = productRoute ? (filtered[0]?.name || "Product not found") : (selected ? normalizeCategoryLabel(selected.name) : "Explore the menu");
    if (catalogCount) catalogCount.textContent = productRoute ? "" : filtered.length + (filtered.length === 1 ? " item" : " items");
    if (!filtered.length) {
      productGrid.innerHTML = "";
      catalogStatus.textContent = productRoute ? "This product could not be found." : (products.length ? "No menu items match your search or category." : "Our menu is being prepared. Contact Steptown for today’s catering options.");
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

  const menuPageSize = 12;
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
    if (categorySlug) params.set("category", categorySlug);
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
        showcaseIndex = nextIndex;
        renderCategoryPhotoShowcase(showcaseItems, true);
        startShowcaseRotation();
      }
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

  // Keep the 0e7d3e9 mobile category search behavior unchanged.
  if (searchInput && !window.matchMedia("(min-width: 1024px)").matches) {
    searchInput.addEventListener("input", () => {
      menuSearch = searchInput.value.trim();
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        try { await fetchMenuPage(0, menuSearch, false); }
        catch (error) { console.warn("Menu search failed:", error.message); }
      }, 160);
    });
  }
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
      if (showcaseTimer) window.clearInterval(showcaseTimer);
      showcaseTimer = null;
      showcaseItems = [];
      renderCategoryPhotoShowcase(visibleProducts());
      syncFeaturedProductCardVisibility();
      startShowcaseRotation();
    };
    syncShowcaseForViewport();
    window.addEventListener("resize", syncShowcaseForViewport, {passive:true});
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) startShowcaseRotation();
      else if (showcaseTimer) {
        window.clearInterval(showcaseTimer);
        showcaseTimer = null;
      }
    });
  }
  if (productDetailRoute) void loadProductDetails();
  else if (pathname !== "/") void loadCatalog();
})();
