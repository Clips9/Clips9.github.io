/* Window Maker Ham Radio Prep — small progressive enhancement for the scrollable mobile nav.
 * Centers the active section link in the horizontal nav so it is visible on narrow screens. */
(function () {
  'use strict';
  var nav = document.querySelector('.nav');
  if (!nav || !nav.querySelector) return;
  var active = nav.querySelector('a.active');
  if (!active) return;
  if (nav.scrollWidth <= nav.clientWidth + 1) return; // nothing to scroll (desktop)
  var nr = nav.getBoundingClientRect();
  var ar = active.getBoundingClientRect();
  var delta = (ar.left - nr.left) - (nav.clientWidth - active.offsetWidth) / 2;
  nav.scrollLeft = Math.max(0, nav.scrollLeft + delta);
})();
