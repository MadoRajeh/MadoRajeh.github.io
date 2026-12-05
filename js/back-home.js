/* "Back to portfolio" and home links: if the visitor came here from the portfolio,
   go back in history instead, so they land exactly where they clicked. */
(function () {
  'use strict';
  var isHome = function (p) { return /^\/(index\.html)?$/.test(p); };
  var fromHome = false;
  try { var ref = new URL(document.referrer); fromHome = ref.origin === location.origin && isHome(ref.pathname); } catch (e) {}
  /* the portfolio also notes when the visitor followed a link from it */
  try { var left = +sessionStorage.getItem('ar-scroll-memory-left') || 0; if (left && Date.now() - left < 3600000) fromHome = true; } catch (e) {}
  /* but not when the previous page was another page of the site */
  try { var r2 = new URL(document.referrer); if (r2.origin === location.origin && !isHome(r2.pathname)) fromHome = false; } catch (e) {}
  if (!fromHome || history.length < 2) return;
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
    if (u.origin !== location.origin || !isHome(u.pathname)) return;
    /* links to a specific part of the homepage (like Contact) still go there */
    if (u.hash && u.hash !== '#work' && u.hash !== '#top') return;
    e.preventDefault();
    history.back();
  });
})();
