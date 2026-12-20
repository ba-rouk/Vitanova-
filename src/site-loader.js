(() => {
  const overlay = document.getElementById("steptown-loader");
  if (!overlay) return;
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    overlay.classList.add("is-leaving");
    window.setTimeout(() => overlay.remove(), 420);
  };
  if (document.readyState === "complete") {
    window.setTimeout(dismiss, 480);
  } else {
    window.addEventListener("load", () => window.setTimeout(dismiss, 480), {once:true});
  }
  window.setTimeout(dismiss, 6500);
})();
