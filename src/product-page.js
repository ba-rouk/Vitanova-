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
 * Full item page: product information and ratings occupy the main 70%,
 * with a dedicated purchase rail and same-category horizontal suggestions.
 */
export function renderProductPage(product, options = {}) {
  if (!product) return "";
  const categoryName = options.categoryName || product.category_name || product.category?.name || "Menu";
  const reference = product.slug || productSlug(product);
  const href = "/order?product=" + encodeURIComponent(reference);
  const related = Array.isArray(options.relatedProducts) ? options.relatedProducts : [];
  const relatedMarkup = related.length
    ? related.map((item, index) => renderProductCard(item, {
        categoryName: item.category_name || categoryName,
        liked: Array.isArray(options.favouriteIds) && options.favouriteIds.includes(String(item.id)),
        eager: index === 0,
        extraClass: "product-related-card"
      })).join("")
    : '<p class="product-related-empty">More items from this category will appear here.</p>';

  return '<div class="product-detail-page">' +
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
      '</section>' +
      '<aside class="product-purchase-rail" aria-label="Purchase this item">' +
        '<p class="product-purchase-kicker">READY TO ORDER?</p>' +
        '<h2>Make it yours.</h2>' +
        '<p>To complete your purchase, choose one of the options below. Steptown will confirm availability and final details.</p>' +
        '<a class="product-purchase-buy" href="' + escapeHtml(href) + '">Buy now</a>' +
        '<button class="product-purchase-add" type="button" data-add-product="' + escapeHtml(product.id) + '">Add to cart</button>' +
        '<a class="product-purchase-cart" href="/cart">Review your cart</a>' +
      '</aside>' +
    '</div>' +
    '<section class="product-related-section" aria-label="Related products">' +
      '<header><div><p class="product-rating-eyebrow">KEEP EXPLORING</p><h2>More in ' + escapeHtml(categoryName) + '</h2></div><span>Scroll to see more</span></header>' +
      '<div class="product-related-track">' + relatedMarkup + '</div>' +
    '</section>' +
  '</div>';
}
