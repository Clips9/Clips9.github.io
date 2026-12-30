/* Window Maker Ham Radio Prep — /tools/antenna-length/ calculator (vanilla JS, no dependencies).
 * The same formulas and constants are checked in verify.py against tool_data.py. */
(function () {
  'use strict';

  var dataEl = document.getElementById('antenna-data');
  if (!dataEl) return;
  var DATA = JSON.parse(dataEl.textContent);
  var CFG = DATA.cfg;
  var BANDS = DATA.bands || [];

  var freqEl = document.getElementById('ant-freq');
  var vfEl = document.getElementById('ant-vf');
  var typeEl = document.getElementById('ant-type');
  var errEl = document.getElementById('ant-error');
  var outEl = document.getElementById('ant-results');
  var harmEl = document.getElementById('ant-harmonics');
  var presetBtns = Array.prototype.slice.call(document.querySelectorAll('.preset[data-freq]'));

  var FT_M = 0.3048;

  function num(x) { return (Math.round(x * 1000) / 1000).toFixed(3); }
  function fmt(x, d) { return x.toFixed(d); }
  function ftIn(ft) {
    var inches = Math.round(ft * 12);
    var f = Math.floor(inches / 12);
    var i = inches - f * 12;
    return f + ' ft ' + i + ' in';
  }
  function both(ft, d) {
    d = d === undefined ? 2 : d;
    return { main: fmt(ft, d) + ' ft', sub: ftIn(ft) + ' \u00b7 ' + fmt(ft * FT_M, d) + ' m' };
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function row(key, label, main, sub, primary) {
    return '<div class="res-row' + (primary ? ' res-primary' : '') + '">' +
      '<span class="res-label">' + label + '</span>' +
      '<span class="res-val" data-res="' + key + '">' + main + '</span>' +
      (sub ? '<span class="res-sub">' + sub + '</span>' : '') +
      '</div>';
  }

  function calc(f, vf) {
    var scale = vf / CFG.vfReference;
    var lam = CFG.lambdaFt / f;
    var half = CFG.halfFactor * scale / f;
    var quarter = CFG.quarterFactor * scale / f;
    return {
      lambda: lam,
      half: half,
      leg: half / 2,
      quarter: quarter,
      threeQuarter: quarter * 3,
      cut: half * (1 + CFG.trimMargin),
      cutLeg: half * (1 + CFG.trimMargin) / 2,
      cutQuarter: quarter * (1 + CFG.trimMargin),
      cutLong: quarter * 3 * (1 + CFG.trimMargin),
      counterpoise: lam * CFG.counterpoiseFraction,
      radial: quarter * 1.05
    };
  }

  function bandOf(f) {
    for (var i = 0; i < BANDS.length; i++) {
      if (f >= BANDS[i][1] - 1e-9 && f <= BANDS[i][2] + 1e-9) return BANDS[i][0];
    }
    return '';
  }

  function ordinal(n) {
    return n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  }

  function render() {
    var f = parseFloat(freqEl.value);
    var vf = parseFloat(vfEl.value);

    if (!isFinite(f) || f <= 0.01 || f > 50000) {
      errEl.textContent = 'Enter a frequency between 0.02 and 50,000 MHz (for example 14.175 for 20 meters).';
      errEl.hidden = false;
      outEl.innerHTML = '';
      if (harmEl) harmEl.innerHTML = '';
      return;
    }
    if (!isFinite(vf) || vf < 0.5 || vf > 1.0) {
      errEl.textContent = 'Velocity factor must be between 0.50 and 1.00 (wire antennas are usually 0.93\u20130.97; the classic 468/f formula uses 0.95).';
      errEl.hidden = false;
      outEl.innerHTML = '';
      if (harmEl) harmEl.innerHTML = '';
      return;
    }
    errEl.hidden = true;
    errEl.textContent = '';

    var L = calc(f, vf);
    var type = typeEl.value;
    var ft = CFG.lambdaFt;
    var html = '';
    var harmHtml = '';

    if (type === 'dipole') {
      var tot = both(L.half), leg = both(L.leg), cut = both(L.cut), cutLeg = both(L.cutLeg), lam = both(L.lambda);
      html += row('total-ft', 'Total length \u2014 half-wave dipole', tot.main, tot.sub, true);
      html += row('leg-ft', 'Each leg \u2014 cut two', leg.main, leg.sub);
      html += row('cut-total-ft', 'Start here \u2014 cut ' + Math.round(CFG.trimMargin * 100) + '% long (total)', cut.main, cut.sub + ' (legs ' + fmt(L.cutLeg, 2) + ' ft each)');
      html += row('lambda-ft', 'One full wavelength \u03bb (free space, ' + fmt(ft, 0) + ' / f)', lam.main, lam.sub);
    } else if (type === 'efhw') {
      var eTot = both(L.half), eCut = both(L.cut), cp = both(L.counterpoise);
      html += row('total-ft', 'Total wire length \u2014 end-fed half-wave', eTot.main, eTot.sub, true);
      html += row('cut-total-ft', 'Start here \u2014 cut ' + Math.round(CFG.trimMargin * 100) + '% long', eCut.main, eCut.sub);
      html += row('counterpoise-ft', 'Counterpoise starting length (\u2248 0.05 \u03bb)', cp.main, cp.sub);
      html += row('lambda-ft', 'One full wavelength \u03bb (free space)', both(L.lambda).main, both(L.lambda).sub);
      for (var n = 2; n <= 5; n++) {
        var hf = f * n;
        var hb = bandOf(hf);
        harmHtml += '<li><strong>' + ordinal(n) + ' harmonic</strong> \u00b7 ' + fmt(hf, 3) + ' MHz' +
          (hb ? ' <span class="badge badge-green">' + esc(hb) + ' band</span>' : ' <span class="badge badge-soft">no US amateur band</span>') + '</li>';
      }
      if (harmEl) {
        harmEl.innerHTML = '<h3 class="res-h">EFHW harmonic resonances</h3>' +
          '<p class="tiny">A half-wave end-fed wire also resonates near whole-number multiples of its fundamental: a 40 m EFHW is the classic 40 \u2192 20 \u2192 15 \u2192 10 m antenna (2nd, 3rd and 4th harmonics). Use a 49:1 transformer and expect to retune the harmonics with a tuner.</p>' +
          '<ul class="harm-list">' + harmHtml + '</ul>';
      }
    } else if (type === 'gp') {
      var v = both(L.quarter), r = both(L.radial), cv = both(L.cutQuarter);
      html += row('total-ft', 'Vertical radiator \u2014 quarter-wave', v.main, v.sub, true);
      html += row('radial-ft', 'Each radial \u2014 cut 3 or 4, ~5% longer', r.main, r.sub);
      html += row('cut-total-ft', 'Start here \u2014 cut ' + Math.round(CFG.trimMargin * 100) + '% long (vertical)', cv.main, cv.sub);
      html += row('lambda-ft', 'One full wavelength \u03bb (free space)', both(L.lambda).main, both(L.lambda).sub);
      if (harmEl) harmEl.innerHTML = '';
    } else {
      var lg = both(L.threeQuarter), sh = both(L.quarter), cl = both(L.cutLong), cs = both(L.cutQuarter);
      html += row('total-ft', 'Long element \u2014 three-quarter wave', lg.main, lg.sub, true);
      html += row('leg-ft', 'Short element \u2014 quarter wave', sh.main, sh.sub);
      html += row('cut-total-ft', 'Start here \u2014 cut ' + Math.round(CFG.trimMargin * 100) + '% long (long element)', cl.main, cl.sub);
      html += row('cut-short-ft', 'Start here \u2014 cut ' + Math.round(CFG.trimMargin * 100) + '% long (short element)', cs.main, cs.sub);
      if (harmEl) harmEl.innerHTML = '';
    }
    outEl.innerHTML = html;

    // Preset highlight state
    presetBtns.forEach(function (b) {
      var bf = parseFloat(b.getAttribute('data-freq'));
      b.setAttribute('aria-pressed', Math.abs(bf - f) < 1e-6 ? 'true' : 'false');
    });
  }

  function applyPreset(btn) {
    freqEl.value = btn.getAttribute('data-freq');
    var t = btn.getAttribute('data-type');
    if (t) typeEl.value = t;
    render();
  }

  presetBtns.forEach(function (b) {
    b.addEventListener('click', function () { applyPreset(b); });
  });
  freqEl.addEventListener('input', render);
  vfEl.addEventListener('input', render);
  typeEl.addEventListener('change', render);

  render();
})();
