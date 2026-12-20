(() => {
  const input = document.querySelector("#menu-search");
  const field = input?.closest(".menu-search");
  if (!input || !field || !window.matchMedia("(min-width: 1024px)").matches) return;
  const headerMount = document.querySelector(".route-search-mount");
  if (headerMount && !headerMount.contains(field)) headerMount.append(field);

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[character]);

  const safeImage = value => {
    try {
      const url = new URL(String(value || ""), window.location.origin);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };

  const productHref = product => {
    const slug = String(product.slug || product.name || product.id || "")
      .toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "/product/" + encodeURIComponent(slug || product.id);
  };

  const priceLabel = product => {
    if (product.price == null || product.price === "") return "Price on request";
    const value = new Intl.NumberFormat("en-RW", {
      style:"currency", currency:"RWF", maximumFractionDigits:0
    }).format(Number(product.price));
    return value + " per " + (product.price_unit_label || product.price_unit || "unit");
  };

  const searchRoot = field.closest(".route-search-mount") || field.parentElement;
  const dropdown = document.createElement("div");
  dropdown.className = "desktop-search-suggestions";
  dropdown.hidden = true;
  dropdown.setAttribute("role", "listbox");
  dropdown.setAttribute("aria-label", "Product search suggestions");
  searchRoot.append(dropdown);
  input.setAttribute("autocomplete", "off");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");

  let debounceTimer = null;
  let requestNumber = 0;

  const close = () => {
    dropdown.hidden = true;
    dropdown.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
  };

  const renderResults = products => {
    if (!products.length) {
      dropdown.innerHTML = '<div class="desktop-search-empty" role="status">No matches</div>';
    } else {
      dropdown.innerHTML = products.slice(0, 6).map(product => {
        const firstImage = Array.isArray(product.images) ? product.images[0] : null;
        const image = safeImage(firstImage?.url || product.image_urls?.[0] || product.image_url);
        const category = product.category_name || product.category?.name || "Menu";
        return '<a class="desktop-search-result" role="option" href="' + escapeHtml(productHref(product)) + '">' +
          (image
            ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy" decoding="async">'
            : '<span class="desktop-search-result-placeholder">steptown</span>') +
          '<span class="desktop-search-result-copy"><strong>' + escapeHtml(product.name || "Menu item") + '</strong>' +
          '<small>' + escapeHtml(category) + '</small></span>' +
          '<span class="desktop-search-result-price">' + escapeHtml(priceLabel(product)) + '</span>' +
        '</a>';
      }).join("");
    }
    dropdown.hidden = false;
    input.setAttribute("aria-expanded", "true");
  };

  const search = async query => {
    const currentRequest = ++requestNumber;
    try {
      const params = new URLSearchParams({limit:"6", offset:"0", q:query});
      const response = await fetch("/api/catalog?" + params.toString(), {
        credentials:"same-origin",
        headers:{Accept:"application/json"},
        cache:"no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (currentRequest !== requestNumber) return;
      if (!response.ok) throw new Error(data.error || "Search is unavailable.");
      renderResults(Array.isArray(data.products) ? data.products : []);
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      dropdown.innerHTML = '<div class="desktop-search-empty" role="status">Search is unavailable. Try again.</div>';
      dropdown.hidden = false;
      input.setAttribute("aria-expanded", "true");
      console.warn("Steptown product search:", error.message);
    }
  };

  const queueSearch = () => {
    const query = input.value.trim();
    if (debounceTimer) window.clearTimeout(debounceTimer);
    if (!query) {
      requestNumber += 1;
      close();
      return;
    }
    debounceTimer = window.setTimeout(() => void search(query), 240);
  };

  input.addEventListener("input", queueSearch);
  input.addEventListener("focus", () => {
    if (input.value.trim()) queueSearch();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      close();
      return;
    }
    if (event.key === "Enter") {
      const query = input.value.trim();
      if (!query) return;
      event.preventDefault();
      window.location.assign("/categories?q=" + encodeURIComponent(query));
    }
  });

  document.addEventListener("pointerdown", event => {
    if (!searchRoot.contains(event.target)) close();
  });
  window.addEventListener("resize", () => {
    if (!window.matchMedia("(min-width: 1024px)").matches) close();
  }, {passive:true});
})();