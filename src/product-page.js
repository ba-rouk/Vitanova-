import { renderProductCard, productSlug } from "./product-card.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;"
})[character]);

function ratingStars() {
  return [1,2,3,4,5].map(value =>
    '<button type="button" class="product-rating-star" data-set-rating="' + value +
    '" aria-label="Rate ' + value + ' out of 5" aria-pressed="false">★</button>'
  ).join("");
}

/**
 * Desktop product discovery has three clear sections:
 * 1. Product and purchase actions.
 * 2. Items from the same category.
 * 3. The rest of the catalogue.
 *
 * CSS keeps the third section hidden below the desktop breakpoint so this
 * desktop-only extension does not alter the locked mobile composition.
 */
export function renderProductPage(product, options = {}) {
  if (!product) return "";
  const categoryName = options.categoryName || product.category_name || product.category?.name || "Menu";
  const reference = product.slug || productSlug(product);
  const href = "/order?product=" + encodeURIComponent(reference);
  const related = Array.isArray(options.relatedProducts) ? options.relatedProducts : [];
  const otherProducts = Array.isArray(options.otherProducts) ? options.otherProducts : [];

  const renderSuggestions = (items, extraClass) => items.length
    ? items.map((item, index) => renderProductCard(item, {
        categoryName: item.category_name || categoryName,
        liked: Array.isArray(options.favouriteIds) && options.favouriteIds.includes(String(item.id)),
        eager: index === 0,
        extraClass
      })).join("")
    : '<p class="product-related-empty">There are no more items to show here yet.</p>';

  const relatedMarkup = renderSuggestions(related, "product-related-card");
  const otherMarkup = renderSuggestions(otherProducts, "product-other-card");

  return '<div class="product-detail-page">' +
    '<section class="product-detail-top" aria-label="Selected product and purchase options">' +
      '<div class="product-detail-layout">' +
        '<section class="product-detail-main" aria-label="Product information">' +
          renderProductCard(product, {...options, detail:true, eager:true}) +

        '</section>' +
        '<aside class="product-purchase-rail" aria-label="Purchase this item">' +
          '<p class="product-purchase-kicker">READY TO ORDER?</p>' +
          '<h2>Make it yours.</h2>' +
          '<p>Choose how you would like to order. Steptown will confirm availability and final details.</p>' +
          '<div class="product-desktop-info" hidden aria-label="Product information">' +
            '<div><small>DELIVERY</small><strong>Pickup &amp; delivery</strong></div>' +
            '<div><small>RATING</small><strong data-desktop-current-rating>Loading ratings…</strong></div>' +
            '<div><small>CATEGORY</small><strong>' + escapeHtml(categoryName) + '</strong></div>' +
          '</div>' +
          '<a class="product-purchase-buy" href="' + escapeHtml(href) + '">Buy now</a>' +
          '<button class="product-purchase-add" type="button" data-add-product="' + escapeHtml(product.id) + '">Add to cart</button>' +
        '</aside>' +
      '</div>' +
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
    '</section>' +
    '<section class="product-related-section" aria-label="Related products from the same category">' +
      '<header><div><p class="product-rating-eyebrow">SAME CATEGORY</p><h2>More in ' + escapeHtml(categoryName) + '</h2></div><span>Related items</span></header>' +
      '<div class="product-related-track">' + relatedMarkup + '</div>' +
    '</section>' +
    '<section class="product-other-section" aria-label="Other products on Steptown">' +
      '<header><div><p class="product-rating-eyebrow">KEEP DISCOVERING</p><h2>Explore the rest of the menu</h2></div><span>More from Steptown</span></header>' +
      '<div class="product-other-grid">' + otherMarkup + '</div>' +
    '</section>' +
  '</div>';
}
