/* Window Maker Ham Radio Prep — question pool filter (static pages, vanilla JS) */
(function () {
  'use strict';

  var root = document.getElementById('pool-page');
  if (!root) return;

  var cards = Array.prototype.slice.call(root.querySelectorAll('.qcard'));
  var blocks = Array.prototype.slice.call(root.querySelectorAll('.group-block'));
  var search = document.getElementById('pool-search');
  var groupSel = document.getElementById('pool-group');
  var count = document.getElementById('pool-count');
  var empty = document.getElementById('pool-empty');
  var total = cards.length;

  cards.forEach(function (c) {
    c._searchText = (c.textContent || '').toLowerCase();
  });

  function applyFilter() {
    var q = (search.value || '').trim().toLowerCase();
    var terms = q ? q.split(/\s+/).filter(Boolean) : [];
    var g = groupSel ? groupSel.value : '';
    var shown = 0;

    cards.forEach(function (c) {
      var ok = (!g || c.dataset.group === g);
      if (ok) {
        for (var i = 0; i < terms.length; i++) {
          if (c._searchText.indexOf(terms[i]) < 0) { ok = false; break; }
        }
      }
      c.hidden = !ok;
      if (ok) shown += 1;
    });

    blocks.forEach(function (b) {
      b.hidden = !b.querySelector('.qcard:not([hidden])');
    });

    if (count) count.textContent = 'Showing ' + shown + ' of ' + total + ' questions';
    if (empty) empty.hidden = shown !== 0;
  }

  function setAllAnswers(open) {
    Array.prototype.slice.call(root.querySelectorAll('details.qans')).forEach(function (d) {
      d.open = open;
    });
  }

  function openHash() {
    var id = '';
    try { id = decodeURIComponent((location.hash || '').replace('#', '')); } catch (e) { id = ''; }
    if (!id) return;
    var el = document.getElementById(id);
    if (el && el.classList.contains('qcard')) {
      // make sure the card is visible even if a filter would hide it
      if (el.hidden) {
        if (search) search.value = '';
        if (groupSel) groupSel.value = '';
        applyFilter();
      }
      var d = el.querySelector('details.qans');
      if (d) d.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  if (search) {
    search.addEventListener('input', applyFilter);
    var params = new URLSearchParams(location.search);
    var pre = params.get('q');
    if (pre) search.value = pre;
  }
  if (groupSel) groupSel.addEventListener('change', applyFilter);

  var showBtn = document.getElementById('btn-show-answers');
  var hideBtn = document.getElementById('btn-hide-answers');
  if (showBtn) showBtn.addEventListener('click', function () { setAllAnswers(true); });
  if (hideBtn) hideBtn.addEventListener('click', function () { setAllAnswers(false); });

  window.addEventListener('hashchange', openHash);

  applyFilter();
  openHash();
})();
