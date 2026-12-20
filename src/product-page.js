import { renderProductCard, productSlug } from "./product-card.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[character]);

function ratingStars() {
  return [1,2,3,4,5].map(value =>
    '<button type="button" class="product-rating-star" data-set-rating="' + value +
    '" aria-label="Rate ' + value + ' out of 5" aria-pressed="false">★</button>'
  ).join("");
}

/**
 * Shared full item page used by both Categories item links and Home swipe-right.
 * The card/gallery, rating panel, info boxes and category suggestions all use
 * the same product payload; the server keeps the existing order and rating APIs.
 */
export function renderProductPage(product, options = {}) {
  if (!product) return "";
  const categoryName = options.categoryName || product.category_name || product.category?.name || "Menu";
  const reference = product.slug || productSlug(product);
  const href = "/order?product=" + encodeURIComponent(reference);
  const favouriteIds = Array.isArray(options.favouriteIds) ? options.favouriteIds.map(String) : [];
  const related = Array.isArray(options.relatedProducts) ? options.relatedProducts : [];
  const explore = Array.isArray(options.exploreProducts) ? options.exploreProducts : [];
  const renderDiscoveryCards = (items, extraClass, emptyCopy) => items.length
    ? items.map((item, index) => renderProductCard(item, {
        categoryName: item.category_name || item.category?.name || categoryName,
        liked: favouriteIds.includes(String(item.id)),
        eager: index === 0,
        extraClass
      })).join("")
    : '<p class="product-discovery-empty">' + escapeHtml(emptyCopy) + '</p>';
  const relatedMarkup = renderDiscoveryCards(related, "product-related-card", "More items in this category will appear here.");
  const exploreMarkup = renderDiscoveryCards(explore, "product-explore-card", "More menu items will appear here.");
  const id = escapeHtml(product.id);

  return '<div class="product-detail-page">' +
    '<button type="button" class="product-detail-back" data-product-back aria-label="Go back">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg><span>Back</span>' +
    '</button>' +
    '<div class="product-detail-layout">' +
      '<section class="product-detail-main" aria-label="Product information">' +
        renderProductCard(product, {...options, detail:true, eager:true}) +
        '<section class="product-rating-panel" data-product-rating aria-label="Customer rating">' +
          '<div class="product-rating-panel-heading"><div><p class="product-rating-eyebrow">CUSTOMER FEEDBACK</p><h2>Rate this item</h2></div>' +
            '<div class="product-rating-overview"><strong data-current-rating>Loading ratings…</strong><span data-rating-average-stars aria-hidden="true">☆☆☆☆☆</span></div></div>' +
          '<p class="product-rating-own" data-user-rating hidden></p>' +
          '<div class="product-rating-picker" data-rating-picker>' +
            '<p data-rating-choice-label>Select 1–5 stars</p>' +
            '<div class="product-rating-stars" role="group" aria-label="Choose your rating">' + ratingStars() + '</div>' +
            '<button type="button" class="product-rating-save" data-save-rating disabled>Save rating</button>' +
          '</div>' +
          '<p class="product-rating-error" data-rating-error role="status" aria-live="polite"></p>' +
        '</section>' +
        '<section class="product-detail-info-grid" aria-label="Product information">' +
          '<div class="product-detail-info-box"><span>Delivery</span><strong>Confirm on order</strong></div>' +
          '<div class="product-detail-info-box"><span>Rating</span><strong data-product-info-rating>No ratings yet</strong></div>' +
          '<div class="product-detail-info-box"><span>Category</span><strong>' + escapeHtml(categoryName) + '</strong></div>' +
        '</section>' +
      '</section>' +
      '<aside class="product-purchase-rail" aria-label="Purchase this item">' +
        '<p class="product-purchase-kicker">READY TO ORDER?</p>' +
        '<h2>Make it yours.</h2>' +
        '<p>To complete your purchase, click one of the buttons below.</p>' +
        '<a class="product-purchase-buy" href="' + escapeHtml(href) + '">Buy it now</a>' +
        '<button class="product-purchase-add" type="button" data-add-product="' + id + '">Add to cart</button>' +
        '<a class="product-purchase-cart" href="/cart">Review your cart</a>' +
      '</aside>' +
    '</div>' +
    '<section class="product-related-section product-discovery-section" aria-label="More products in this category">' +
      '<header><div><p class="product-rating-eyebrow">FROM THE SAME CATEGORY</p><h2>More in ' + escapeHtml(categoryName) + '</h2></div></header>' +
      '<div class="product-discovery-grid product-related-grid">' + relatedMarkup + '</div>' +
    '</section>' +
    '<section class="product-explore-section product-discovery-section" aria-label="Explore more products">' +
      '<header><div><p class="product-rating-eyebrow">KEEP EXPLORING</p><h2>Explore more</h2></div></header>' +
      '<div class="product-discovery-grid product-explore-grid">' + exploreMarkup + '</div>' +
    '</section>' +
  '</div>';
}
