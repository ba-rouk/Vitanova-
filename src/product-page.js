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

function heartIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.7Z"></path></svg>';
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
  const liked = Boolean(options.liked);
  const related = Array.isArray(options.relatedProducts) ? options.relatedProducts : [];
  const relatedMarkup = related.length
    ? related.map((item, index) => renderProductCard(item, {
        categoryName: item.category_name || item.category?.name || categoryName,
        liked: Array.isArray(options.favouriteIds) && options.favouriteIds.includes(String(item.id)),
        eager: index === 0,
        extraClass: "product-related-card"
      })).join("")
    : '<p class="product-related-empty">More items from this category will appear here.</p>';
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
    '<section class="product-related-section" aria-label="Related products">' +
      '<header><div><p class="product-rating-eyebrow">KEEP EXPLORING</p><h2>More in ' + escapeHtml(categoryName) + '</h2></div>' +
        '<div class="product-related-controls">' +
          '<span>Scroll to see more</span>' +
          '<button type="button" data-related-scroll="previous" aria-label="Previous products"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg></button>' +
          '<button type="button" data-related-scroll="next" aria-label="Next products"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg></button>' +
        '</div>' +
      '</header>' +
      '<div class="product-related-track">' + relatedMarkup + '</div>' +
    '</section>' +
    '<div class="product-detail-mobile-actions" aria-label="Product actions">' +
      '<button type="button" class="product-detail-mobile-like' + (liked ? " is-saved" : "") + '"' +
        ' data-favourite="' + id + '" aria-label="' + (liked ? "Unlike item" : "Like item") + '"' +
        ' aria-pressed="' + liked + '">' + heartIcon() + '</button>' +
      '<a class="product-detail-mobile-buy" href="' + escapeHtml(href) + '">Buy it now</a>' +
      '<button type="button" class="product-detail-mobile-add" data-add-product="' + id + '">Add to cart</button>' +
    '</div>' +
  '</div>';
}
