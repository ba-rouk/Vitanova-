(() => {
  const overlay = document.getElementById("steptown-loader");
  if (!overlay) return;

  const dismiss = () => overlay.remove();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", dismiss, { once:true });
  } else {
    dismiss();
  }
})();
