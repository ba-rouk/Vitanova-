(() => {
  const overlay = document.getElementById("steptown-loader");
  if (!overlay) return;

  const startedAt = Number(window.__steptownLoaderStarted) || performance.now();
  let dismissed = false;

  const dismissAfterReady = () => {
    if (dismissed) return;
    const remaining = Math.max(0, 600 - (performance.now() - startedAt));
    window.setTimeout(() => {
      if (dismissed) return;
      dismissed = true;
      overlay.classList.add("is-leaving");
      window.setTimeout(() => overlay.remove(), 300);
    }, remaining);
  };

  if (document.readyState === "complete") {
    dismissAfterReady();
  } else {
    window.addEventListener("load", dismissAfterReady, {once:true});
  }
})();