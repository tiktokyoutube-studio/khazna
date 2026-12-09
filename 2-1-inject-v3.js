/* Khazna desktop shim.
   The site's own preview is now the fast path and carries the format guard, so the
   desktop must not override it: it plays in the page, reuses the warm signed URL and
   the site's prefetch, and shows the format card for files this machine cannot decode.
   This shim only marks the desktop session and keeps the site's player as-is. */
(function () {
  if (window.__khaznaDesk) return;
  window.__khaznaDesk = true;
})();
