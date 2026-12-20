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

  if (typeof window.fetch === "function") {
    const originalFetch = window.fetch.bind(window);
    const completeRequest = () => {
      activeFetches = Math.max(0, activeFetches - 1);
      dismiss();
    };
    window.fetch = (...args) => {
      activeFetches += 1;
      clearScheduledDismiss();
      let request;
      try {
        request = originalFetch(...args);
      } catch (error) {
        completeRequest();
        throw error;
      }
      return Promise.resolve(request).then(response => {
        // Keep counting until the response body has finished arriving, while
        // returning the original Response immediately to the application.
        try {
          Promise.resolve(response.clone().arrayBuffer()).catch(() => {}).finally(completeRequest);
        } catch {
          completeRequest();
        }
        return response;
      }, error => {
        completeRequest();
        throw error;
      });
    };
  }

  if (pageLoaded) dismiss();
  else window.addEventListener("load", () => {
    pageLoaded = true;
    dismiss();
  }, {once:true});

  // Do not trap a visitor behind the loader if a network request stalls forever.
  window.setTimeout(() => {
    if (dismissed) return;
    pageLoaded = true;
    activeFetches = 0;
    dismiss();
  }, 15000);
})();