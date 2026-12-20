(() => {
  const overlay = document.getElementById("steptown-loader");
  if (!overlay) return;

  const startedAt = Number(window.__steptownLoaderStarted) || performance.now();
  const minimumVisibleMs = 600;
  const fadeMs = 300;
  let activeFetches = 0;
  let pageLoaded = document.readyState === "complete";
  let dismissed = false;
  let scheduledDismiss = null;

  const clearScheduledDismiss = () => {
    if (scheduledDismiss !== null) {
      window.clearTimeout(scheduledDismiss);
      scheduledDismiss = null;
    }
  };

  const dismiss = () => {
    if (dismissed || !pageLoaded || activeFetches > 0) return;
    clearScheduledDismiss();
    const remaining = Math.max(0, minimumVisibleMs - (performance.now() - startedAt));
    scheduledDismiss = window.setTimeout(() => {
      scheduledDismiss = null;
      if (dismissed || !pageLoaded || activeFetches > 0) return;
      dismissed = true;
      overlay.classList.add("is-leaving");
      window.setTimeout(() => overlay.remove(), fadeMs);
    }, remaining);
  };

  // Count initial catalogue, account and order data requests so the overlay
  // stays visible until content is ready, not just until HTML has loaded.
  if (typeof window.fetch === "function") {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (...args) => {
      activeFetches += 1;
      clearScheduledDismiss();
      let request;
      try {
        request = originalFetch(...args);
      } catch (error) {
        activeFetches = Math.max(0, activeFetches - 1);
        dismiss();
        throw error;
      }
      return Promise.resolve(request).finally(() => {
        activeFetches = Math.max(0, activeFetches - 1);
        dismiss();
      });
    };
  }

  if (pageLoaded) dismiss();
  else window.addEventListener("load", () => {
    pageLoaded = true;
    dismiss();
  }, {once:true});

  // Broken/aborted networks should not leave a permanent blocking overlay.
  window.setTimeout(() => {
    if (dismissed) return;
    pageLoaded = true;
    activeFetches = 0;
    dismiss();
  }, 15000);
})();