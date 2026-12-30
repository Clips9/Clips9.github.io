/* Window Maker Ham Radio Prep — outbound click hook (no cookies, no storage).
 *
 * Links to Amazon and Gumroad carry data-outbound="amazon|gumroad" plus
 * data-placement and (Amazon) data-asin or (Gumroad) data-utm-content.
 * This file listens for clicks on those links and, only if an analytics
 * tool is configured in config.json (analytics.ga4_id → gtag), sends one
 * GA4 event named "outbound_click". With no analytics ID configured it is
 * a safe no-op: nothing is sent, set or stored.
 */
(function () {
  'use strict';
  if (!document.addEventListener) return;

  function findLink(node) {
    while (node && node.nodeName !== 'A') {
      node = node.parentElement || node.parentNode;
    }
    return node && node.nodeName === 'A' ? node : null;
  }

  document.addEventListener('click', function (ev) {
    var a = findLink(ev.target);
    if (!a || !a.getAttribute) return;
    var kind = a.getAttribute('data-outbound');
    if (!kind) return;

    var payload = {
      link_url: a.href,
      link_domain: a.hostname || '',
      outbound: true,
      outbound_type: kind,
      placement: a.getAttribute('data-placement') || '',
      page_path: location.pathname
    };
    if (kind === 'amazon') {
      payload.asin = a.getAttribute('data-asin') || '';
    } else if (kind === 'gumroad') {
      payload.utm_content = a.getAttribute('data-utm-content') || '';
    }

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'outbound_click', payload);
    } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
      var hit = { event: 'outbound_click' };
      for (var k in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, k)) hit[k] = payload[k];
      }
      window.dataLayer.push(hit);
    }
  }, true);
})();
