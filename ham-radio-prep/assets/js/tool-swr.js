/* Window Maker Ham Radio Prep — /tools/swr-coax/ calculator (vanilla JS, no dependencies).
 * SWR / return loss / reflected power / mismatch loss + coax cable loss with datasheet tables.
 * The same formulas and data are checked in verify.py against tool_data.py. */
(function () {
  'use strict';

  var dataEl = document.getElementById('swr-data');
  if (!dataEl) return;
  var DATA = JSON.parse(dataEl.textContent);
  var CABLES = DATA.cables || [];
  var CABLE_BY_ID = {};
  CABLES.forEach(function (c) { CABLE_BY_ID[c.id] = c; });

  var FT_M = 0.3048;

  function fmt(x, d) { return x.toFixed(d); }
  function num(x) { return (Math.round(x * 1000) / 1000).toFixed(3); }
  function row(key, label, main, sub, primary) {
    return '<div class="res-row' + (primary ? ' res-primary' : '') + '">' +
      '<span class="res-label">' + label + '</span>' +
      '<span class="res-val" data-res="' + key + '">' + main + '</span>' +
      (sub ? '<span class="res-sub">' + sub + '</span>' : '') +
      '</div>';
  }

  // ---------- SWR calculator ----------
  var modeEl = document.getElementById('swr-mode');
  var fwdEl = document.getElementById('swr-fwd');
  var refEl = document.getElementById('swr-ref');
  var swrEl = document.getElementById('swr-swr');
  var rlEl = document.getElementById('swr-rl');
  var swrErr = document.getElementById('swr-error');
  var swrOut = document.getElementById('swr-results');

  function showFields() {
    var mode = modeEl.value;
    Array.prototype.slice.call(document.querySelectorAll('[data-mode-field]')).forEach(function (el) {
      el.hidden = el.getAttribute('data-mode-field') !== mode;
    });
  }

  function failSwr(msg) {
    swrErr.textContent = msg;
    swrErr.hidden = false;
    swrOut.innerHTML = '';
  }

  function renderSwr() {
    var mode = modeEl.value;
    var gamma = NaN;
    var fwd = NaN, ref = NaN;

    if (mode === 'fwd-ref') {
      fwd = parseFloat(fwdEl.value);
      ref = parseFloat(refEl.value);
      if (!isFinite(fwd) || fwd <= 0) return failSwr('Forward power must be greater than 0 W (for example 100).');
      if (!isFinite(ref) || ref < 0) return failSwr('Reflected power must be 0 W or more.');
      if (ref > fwd) return failSwr('Reflected power cannot be greater than forward power. Check the two readings.');
      gamma = Math.sqrt(ref / fwd);
    } else if (mode === 'swr') {
      var s = parseFloat(swrEl.value);
      if (!isFinite(s) || s < 1) return failSwr('SWR must be 1.0 or higher (1.0 : 1 is a perfect match).');
      if (s > 1000) return failSwr('That SWR is out of range. Enter a value between 1.0 and 1000.');
      gamma = (s - 1) / (s + 1);
    } else {
      var rl = parseFloat(rlEl.value);
      if (!isFinite(rl) || rl < 0) return failSwr('Return loss must be 0 dB or higher (higher is a better match).');
      if (rl > 100) return failSwr('That return loss is out of range. Enter 0 to 100 dB.');
      gamma = rl >= 99.9 ? 0 : Math.pow(10, -rl / 20);
    }

    swrErr.hidden = true;
    swrErr.textContent = '';

    var swr, rlDb, reflPct, mmLoss, deliveredPct;
    if (gamma <= 0) {
      swr = 1; rlDb = Infinity; reflPct = 0; mmLoss = 0; deliveredPct = 100;
    } else {
      swr = (1 + gamma) / (1 - gamma);
      rlDb = -20 * Math.log10(gamma);
      reflPct = gamma * gamma * 100;
      var kept = 1 - gamma * gamma;
      mmLoss = -10 * Math.log10(Math.max(1e-15, kept));
      deliveredPct = kept * 100;
    }

    var html = '';
    html += row('swr', 'SWR (VSWR)', fmt(swr, 2) + ' : 1', 'Standing wave ratio \u2014 1.0 : 1 is a perfect match', true);
    html += row('rl', 'Return loss', (isFinite(rlDb) ? fmt(rlDb, 2) + ' dB' : '\u221e (perfect match)'),
      isFinite(rlDb) ? 'RL = \u221220 log\u2081\u2080|\u0393| \u2014 higher is better' : 'No reflected wave');
    html += row('gamma', 'Reflection coefficient |\u0393|', fmt(gamma, 3), '\u0393 = (SWR \u2212 1) \u00f7 (SWR + 1)');
    html += row('refl-pct', 'Reflected power', fmt(reflPct, 1) + ' %', 'of the forward power comes back (|\u0393|\u00b2)');
    html += row('mm-loss', 'Mismatch loss', fmt(mmLoss, 2) + ' dB', 'extra loss from the mismatch itself: \u221210 log\u2081\u2080(1 \u2212 |\u0393|\u00b2)');
    html += row('delivered-pct', 'Power delivered (matched-line basis)', fmt(deliveredPct, 1) + ' %', '100 % \u2212 reflected %');
    if (mode === 'fwd-ref') {
      html += row('refl-w', 'Reflected power (watts)', fmt(ref, 2) + ' W', 'from ' + fmt(fwd, 1) + ' W forward');
      html += row('delivered-w', 'Delivered to a matched load', fmt(fwd - ref, 2) + ' W', 'forward minus reflected (before any cable loss)');
    }
    swrOut.innerHTML = html;
  }

  ['input', 'change'].forEach(function (ev) {
    modeEl.addEventListener(ev, function () { showFields(); renderSwr(); });
    [fwdEl, refEl, swrEl, rlEl].forEach(function (el) { el.addEventListener(ev, renderSwr); });
  });

  // ---------- Coax loss calculator ----------
  var cabEl = document.getElementById('coax-cable');
  var lenEl = document.getElementById('coax-len');
  var unitEl = document.getElementById('coax-unit');
  var cfreqEl = document.getElementById('coax-freq');
  var cswrEl = document.getElementById('coax-swr');
  var cErr = document.getElementById('coax-error');
  var cOut = document.getElementById('coax-results');
  var cSrc = document.getElementById('coax-source');
  var cRange = document.getElementById('coax-range-note');

  function cableLoss(c, f) {
    if (c.kind === 'formula') return c.k1 * Math.sqrt(f) + c.k2 * f;
    var p = c.points, i, f1, y1, f2, y2;
    if (f <= p[0][0]) { f1 = p[0][0]; y1 = p[0][1]; f2 = p[1][0]; y2 = p[1][1]; }
    else if (f >= p[p.length - 1][0]) { f1 = p[p.length - 2][0]; y1 = p[p.length - 2][1]; f2 = p[p.length - 1][0]; y2 = p[p.length - 1][1]; }
    else {
      for (i = 0; i < p.length - 1; i++) { if (f <= p[i + 1][0]) break; }
      f1 = p[i][0]; y1 = p[i][1]; f2 = p[i + 1][0]; y2 = p[i + 1][1];
    }
    var t = (Math.log(f) - Math.log(f1)) / (Math.log(f2) - Math.log(f1));
    return Math.exp(Math.log(y1) + t * (Math.log(y2) - Math.log(y1)));
  }

  function failCoax(msg) {
    cErr.textContent = msg;
    cErr.hidden = false;
    cOut.innerHTML = '';
  }

  function renderCoax() {
    var c = CABLE_BY_ID[cabEl.value] || CABLES[0];
    var len = parseFloat(lenEl.value);
    var f = parseFloat(cfreqEl.value);
    var swrLoad = parseFloat(cswrEl.value);
    if (!isFinite(len) || len <= 0 || len > 10000) return failCoax('Cable length must be greater than 0 (up to 10,000 ft or m).');
    if (!isFinite(f) || f <= 0.02 || f > 20000) return failCoax('Frequency must be between 0.02 and 20,000 MHz (for example 14.175 for 20 meters).');
    if (!isFinite(swrLoad) || swrLoad < 1) return failCoax('Antenna SWR must be 1.0 or higher. Enter 1.0 for a perfectly matched antenna.');
    if (swrLoad > 1000) return failCoax('Antenna SWR is out of range (1.0 to 1000).');

    cErr.hidden = true;
    cErr.textContent = '';

    var lenFt = unitEl.value === 'm' ? len / FT_M : len;
    var per100 = cableLoss(c, f);
    var matched = per100 * lenFt / 100;
    var gLoad = (swrLoad - 1) / (swrLoad + 1);
    var gIn = gLoad * Math.pow(10, -matched / 10);
    var swrIn = (1 + gIn) / (1 - gIn);
    var total = matched + 10 * Math.log10((1 - gIn * gIn) / (1 - gLoad * gLoad));
    var delivered = Math.pow(10, -matched / 10) * 100;
    var deliveredSwr = Math.pow(10, -total / 10) * 100;
    var extra = total - matched;

    var html = '';
    html += row('matched-db', 'Matched cable loss (' + fmt(lenFt, lenFt < 10 ? 1 : 0) + ' ft one way)', fmt(matched, 2) + ' dB',
      '\u2248 ' + fmt(delivered, 1) + ' % of the transmitter power reaches a matched antenna', true);
    html += row('db-per-100ft', 'Datasheet attenuation at ' + fmt(f, 3) + ' MHz', fmt(per100, 2) + ' dB / 100 ft',
      fmt(per100 * 3.28084, 2) + ' dB / 100 m \u00b7 ' + c.name + ' (typical, VSWR 1.0, +25 \u00b0C)');
    html += row('swr-radio', 'SWR your meter sees at the radio', fmt(swrIn, 2) + ' : 1',
      'antenna-end SWR is ' + fmt(swrLoad, 2) + ' : 1 \u2014 cable loss hides part of the mismatch');
    html += row('total-db', 'Total loss with that SWR', fmt(total, 2) + ' dB',
      '+' + fmt(extra, 2) + ' dB extra from standing waves \u00b7 \u2248 ' + fmt(deliveredSwr, 1) + ' % reaches the antenna');
    html += row('total-delivered-pct', 'Power delivered to the antenna', fmt(deliveredSwr, 1) + ' %',
      'of the power that enters the cable at the radio');
    cOut.innerHTML = html;

    cSrc.innerHTML = '<strong>' + c.name + '</strong> \u2014 ' + c.note + ' Source: ' + c.source + '.';
    if (cRange) {
      var lo, hi;
      if (c.kind === 'formula') { lo = 30; hi = 8000; }
      else { lo = c.points[0][0]; hi = c.points[c.points.length - 1][0]; }
      cRange.hidden = !(f < lo || f > hi);
      if (f < lo || f > hi) {
        cRange.textContent = 'Note: ' + fmt(f, 3) + ' MHz is outside the datasheet range (' + lo + '\u2013' + hi +
          ' MHz) for ' + c.name + ', so this value is extrapolated.';
      }
    }
  }

  ['input', 'change'].forEach(function (ev) {
    [cabEl, lenEl, unitEl, cfreqEl, cswrEl].forEach(function (el) { el.addEventListener(ev, renderCoax); });
  });

  showFields();
  renderSwr();
  renderCoax();
})();
