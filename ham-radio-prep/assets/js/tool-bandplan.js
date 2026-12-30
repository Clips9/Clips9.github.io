/* Window Maker Ham Radio Prep — /tools/band-plan/ lookup (vanilla JS, no dependencies).
 * US amateur frequency privileges from 47 CFR §97.301 (ITU Region 2), §97.305(c), §97.313.
 * The same data and rules are checked in verify.py against tool_data.py. */
(function () {
  'use strict';

  var dataEl = document.getElementById('bandplan-data');
  if (!dataEl) return;
  var DATA = JSON.parse(dataEl.textContent);
  var BANDS = DATA.bands || [];
  var META = DATA.meta || {};
  var NAMES = META.classNames || { T: 'Technician', G: 'General', A: 'Advanced', E: 'Extra' };
  var ORDER = META.classOrder || ['T', 'G', 'A', 'E'];
  var POOL = META.poolBase || '../../pool/g1/';
  var MODE_LABEL = { any: 'any mode', cw: 'CW', phone: 'phone', digital: 'digital (RTTY/data)' };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function trimNum(x, d) {
    return String(parseFloat(Number(x).toFixed(d)));
  }
  function withComma(n) {
    var parts = String(n).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }
  function altLabel(f, unit) {
    if (unit === 'kHz') return '(' + trimNum(f, 4) + ' MHz)';
    if (unit === 'GHz') return '(' + withComma(trimNum(f * 1000, 0)) + ' MHz)';
    return '(' + withComma(trimNum(f * 1000, 1)) + ' kHz)';
  }
  function freqLabel(f, unit) {
    if (unit === 'kHz') return trimNum(f * 1000, 1) + ' kHz';
    if (unit === 'GHz') return trimNum(f / 1000, 4) + ' GHz';
    return trimNum(f, 4) + ' MHz';
  }
  function fnumNum(v, unit) {
    if (unit === 'kHz') return trimNum(v * 1000, 1);
    if (unit === 'GHz') return trimNum(v / 1000, 4);
    if (Math.abs(v * 10000 - Math.round(v * 10000)) < 1e-6 && Math.abs(v * 1000 - Math.round(v * 1000)) > 1e-9) {
      return trimNum(v, 4);
    }
    return v.toFixed(3);
  }

  function bandFor(f) {
    for (var i = 0; i < BANDS.length; i++) {
      var b = BANDS[i];
      if (f >= b.low - 1e-9 && f <= b.high + 1e-9) return b;
    }
    return null;
  }
  function segsAt(b, f) {
    return b.segments.filter(function (s) {
      var atTop = Math.abs(f - b.high) < 1e-9 && Math.abs(s.high - b.high) < 1e-9;
      return (s.low - 1e-9 <= f && f < s.high - 1e-9) || atTop;
    });
  }
  function clsSegs(b, f, cls) {
    return segsAt(b, f).filter(function (s) { return s.classes.indexOf(cls) >= 0; });
  }
  function modeOk(segs, mode) {
    if (!segs.length) return false;
    if (!mode || mode === 'any') return true;
    if (mode === 'cw') return segs.some(function (s) { return s.modes.indexOf('CW') >= 0; });
    if (mode === 'phone') return segs.some(function (s) { return s.modes.indexOf('Phone') >= 0; });
    if (mode === 'digital') return segs.some(function (s) { return s.modes.indexOf('RTTY/Data') >= 0; });
    return true;
  }
  function uniqModes(segs) {
    var out = [];
    ['CW', 'Phone', 'Image', 'RTTY/Data'].forEach(function (m) {
      if (segs.some(function (s) { return s.modes.indexOf(m) >= 0; })) out.push(m);
    });
    return out;
  }
  function modeName(m) { return m === 'RTTY/Data' ? 'RTTY/data' : m; }
  function badges(modes) {
    return modes.map(function (m) {
      return '<span class="badge badge-green mode-badge" data-mode="' + esc(m) + '">' + esc(modeName(m)) + '</span>';
    }).join(' ');
  }
  function segText(b, s) {
    return '<strong>' + esc(s.label) + '</strong> \u2014 ' + esc(s.modes.map(modeName).join(', '));
  }

  // ---------- Frequency lookup ----------
  var freqEl = document.getElementById('bp-freq');
  var clsEl = document.getElementById('bp-class');
  var modeEl = document.getElementById('bp-mode');
  var errEl = document.getElementById('bp-error');
  var outEl = document.getElementById('bp-result');
  var exampleBtns = Array.prototype.slice.call(document.querySelectorAll('.bp-example[data-freq]'));

  function renderLookup() {
    var f = parseFloat(freqEl.value);
    if (!isFinite(f) || f <= 0) {
      errEl.textContent = 'Enter a frequency in MHz greater than 0 \u2014 for example 14.250 for 20 meters phone, or 7.150 for 40 meters.';
      errEl.hidden = false;
      outEl.innerHTML = '';
      return;
    }
    errEl.hidden = true;
    errEl.textContent = '';

    var cls = clsEl.value;
    var mode = modeEl.value;
    var b = bandFor(f);
    var html = '';

    if (!b) {
      html += '<div class="bp-verdict-card denied">' +
        '<p class="eyebrow">Frequency lookup</p>' +
        '<p class="bp-freq-line" id="bp-freq-line">' + esc(trimNum(f, 4)) + ' MHz</p>' +
        '<p id="bp-band-name" class="bp-band-name">Not in a US amateur band</p>' +
        '<p id="bp-verdict" class="bp-verdict">' + esc(NAMES[cls]) + ': Not allowed</p>' +
        '<p id="bp-verdict-detail" class="bp-detail">No frequency allocation in 47 CFR \u00a797.301 (ITU Region 2) covers ' +
        esc(trimNum(f, 4)) + ' MHz, so an amateur station may not transmit there. (For example, 27.185 MHz is the 11 m Citizens Band \u2014 not amateur radio.) ' +
        'Check the band table below for the exact limits of each band.</p>' +
        '</div>';
      outEl.innerHTML = html;
      return;
    }

    var hits = segsAt(b, f);
    var mine = hits.filter(function (s) { return s.classes.indexOf(cls) >= 0; });
    var allowed = mine.length > 0;
    var allowedMode = allowed && modeOk(mine, mode);

    html += '<div class="bp-verdict-card ' + (allowed ? 'allowed' : 'denied') + '">';
    html += '<p class="eyebrow">Frequency lookup \u00b7 ' + esc(NAMES[cls]) + '</p>';
    html += '<p class="bp-freq-line" id="bp-freq-line">' + esc(freqLabel(f, b.unit)) + ' <span class="tiny">' + esc(altLabel(f, b.unit)) + '</span></p>';
    html += '<p id="bp-band-name" class="bp-band-name">' + esc(b.name) + ' <span class="tiny">' + esc(b.rangeLabel) + '</span></p>';
    html += '<p id="bp-verdict" class="bp-verdict">' + esc(NAMES[cls]) + ': ' + (allowed ? 'Allowed' : 'Not allowed') + '</p>';

    if (allowed) {
      var modes = uniqModes(mine);
      html += '<div id="bp-modes" class="bp-modes">Authorized emissions: ' + badges(modes) + ' <span class="badge badge-soft">CW everywhere authorized</span></div>';
      html += '<p id="bp-verdict-detail" class="bp-detail">' + esc(NAMES[cls]) + ' may transmit at ' + esc(freqLabel(f, b.unit)) + '. ' +
        'Authorized segment: ' +
        mine.map(function (s) { return '<strong>' + esc(s.label) + '</strong>'; }).join(' and ') + '. ' +
        'Maximum power: ' + esc(mine[0].power) + '.</p>';
      if (mine[0].note) {
        html += '<p class="bp-note" id="bp-seg-note">' + esc(mine[0].note) + '</p>';
      }
      if (!allowedMode) {
        html += '<p id="bp-mode-warning" class="bp-warning" role="status"><strong>' + esc(MODE_LABEL[mode]) + ' is not authorized here.</strong> ' +
          esc(NAMES[cls]) + ' may use this frequency, but only for ' + esc(modes.map(modeName).join(', ')) + '.</p>';
      } else {
        html += '<p id="bp-mode-warning" class="bp-ok" role="status">' + (mode === 'any' ? '' : esc(MODE_LABEL[mode]) + ' is permitted at this frequency for ' + esc(NAMES[cls]) + '.') + '</p>';
      }
    } else {
      var anySeg = hits.length > 0;
      var bandSegs = b.segments.filter(function (s) { return s.classes.indexOf(cls) >= 0; });
      var detail;
      if (!anySeg) {
        detail = 'No amateur transmission is authorized at this exact frequency. ' + esc(b.name) + ' has fixed segments only \u2014 see the band plan below.';
      } else if (!bandSegs.length) {
        detail = esc(NAMES[cls]) + ' has no frequency privileges in the ' + esc(b.name) + ' band (47 CFR \u00a797.301).';
      } else {
        detail = esc(NAMES[cls]) + ' may operate on ' + esc(b.name) + ' only in these segments: ' +
          bandSegs.map(function (s) { return segText(b, s); }).join('; ') + '. ' + esc(freqLabel(f, b.unit)) + ' is outside them.';
      }
      html += '<p id="bp-verdict-detail" class="bp-detail">' + detail + '</p>';
      html += '<p id="bp-mode-warning" class="bp-warning" hidden></p>';
    }

    // class comparison table
    html += '<div class="table-wrap bp-classes-wrap"><table class="bp-classes"><thead><tr><th>License class</th><th>At this frequency</th><th>Emissions here</th><th>Max power</th></tr></thead><tbody id="bp-classes">';
    ORDER.forEach(function (c) {
      var cs = hits.filter(function (s) { return s.classes.indexOf(c) >= 0; });
      var st = cs.length ? 'Yes' : 'No';
      html += '<tr data-cls="' + c + '"' + (c === cls ? ' class="bp-row-mine"' : '') + '>' +
        '<th scope="row">' + esc(NAMES[c]) + '</th>' +
        '<td class="bp-state ' + (cs.length ? 'yes' : 'no') + '">' + st + '</td>' +
        '<td>' + (cs.length ? esc(uniqModes(cs).map(modeName).join(', ')) : '\u2014') + '</td>' +
        '<td>' + (cs.length ? esc(cs[0].power) : '\u2014') + '</td></tr>';
    });
    html += '</tbody></table></div>';

    // voluntary band plan
    if (b.plan && b.plan.length) {
      html += '<div class="bp-plan-block"><h3 class="res-h">ARRL voluntary band plan \u2014 ' + esc(b.name) + '</h3>';
      html += '<p class="tiny">Operating convention, not an FCC rule. Local coordination takes precedence.</p><ul id="bp-plan-list" class="bp-plan-list">';
      b.plan.forEach(function (p) {
        html += '<li><strong>' + esc(p[0]) + '</strong> \u2014 ' + esc(p[1]) + '</li>';
      });
      html += '</ul></div>';
    }

    // related G1 questions
    if (b.questions && b.questions.length) {
      html += '<div class="bp-q-block"><h3 class="res-h">General pool G1 questions about ' + esc(b.name) + '</h3><p id="bp-questions" class="bp-questions">';
      html += b.questions.map(function (id) {
        return '<a class="qp-link" href="' + POOL + '#' + esc(id) + '">' + esc(id) + '</a>';
      }).join(' ');
      html += ' <a class="tiny" href="' + POOL + '">All G1 questions \u2192</a></p></div>';
    }
    html += '<p class="tiny" id="bp-cite">Rule text checked ' + esc(META.rulesChecked) + ' against eCFR 47 CFR \u00a7\u00a797.301, 97.303, 97.305, 97.307, 97.313 (ITU Region 2). Reference only \u2014 not legal authorization.</p>';
    html += '</div>';
    outEl.innerHTML = html;

    exampleBtns.forEach(function (btn) {
      var bf = parseFloat(btn.getAttribute('data-freq'));
      btn.setAttribute('aria-pressed', Math.abs(bf - f) < 1e-9 ? 'true' : 'false');
    });
  }

  // ---------- Privilege filter ----------
  var fCls = document.getElementById('bp-filter-class');
  var fMode = document.getElementById('bp-filter-mode');
  var fBody = document.getElementById('bp-filter-tbody');
  var fCount = document.getElementById('bp-filter-count');

  function mergedFor(cls, mode) {
    var rows = [];
    BANDS.forEach(function (b) {
      var items = b.segments.filter(function (s) {
        if (s.classes.indexOf(cls) < 0) return false;
        if (mode === 'phone' && s.modes.indexOf('Phone') < 0) return false;
        if (mode === 'digital' && s.modes.indexOf('RTTY/Data') < 0) return false;
        return true;
      }).map(function (s) { return Object.assign({}, s); });
      items.sort(function (a, c) { return a.low - c.low || a.high - c.high; });
      var merged = [];
      items.forEach(function (s) {
        if (merged.length) {
          var m = merged[merged.length - 1];
          if (Math.abs(m.high - s.low) < 1e-9 &&
              m.modes.join(',') === s.modes.join(',') &&
              m.power === s.power) {
            m.high = s.high;
            m.label = null;
            return;
          }
        }
        merged.push(s);
      });
      if (merged.length) rows.push({ band: b, segs: merged });
    });
    return rows;
  }

  function renderFilter() {
    var cls = fCls.value;
    var mode = fMode.value;
    var rows = mergedFor(cls, mode);
    var html = '';
    var n = 0;
    rows.forEach(function (r) {
      var b = r.band;
      var segHtml = r.segs.map(function (s) {
        var label = s.label;
        if (!label) {
          label = fnumNum(s.low, b.unit) + '\u2013' + fnumNum(s.high, b.unit) + ' ' + b.unit;
        }
        return '<span class="bp-range">' + esc(label) + '</span>';
      }).join('<br>');
      var modesHtml = r.segs.map(function (s) { return esc(uniqModes([s]).map(modeName).join(', ')); })
        .filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' / ');
      var powerHtml = r.segs.map(function (s) { return esc(s.power); })
        .filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' / ');
      html += '<tr data-band="' + esc(b.id) + '"><th scope="row">' + esc(b.short) + '</th><td>' + segHtml + '</td>' +
        '<td>' + modesHtml + '</td><td>' + powerHtml + '</td></tr>';
      n += r.segs.length;
    });
    if (!fBody) return;
    fBody.innerHTML = html;
    if (fCount) {
      fCount.textContent = rows.length + ' band' + (rows.length === 1 ? '' : 's') + ' \u00b7 ' + n + ' segment' + (n === 1 ? '' : 's') +
        ' for ' + NAMES[cls] + ' \u00b7 ' + (MODE_LABEL[mode] || mode);
    }
  }

  function applyExample(btn) {
    freqEl.value = btn.getAttribute('data-freq');
    if (btn.getAttribute('data-class')) clsEl.value = btn.getAttribute('data-class');
    if (btn.getAttribute('data-mode')) modeEl.value = btn.getAttribute('data-mode');
    renderLookup();
  }

  exampleBtns.forEach(function (b) { b.addEventListener('click', function () { applyExample(b); }); });
  freqEl.addEventListener('input', renderLookup);
  clsEl.addEventListener('change', renderLookup);
  modeEl.addEventListener('change', renderLookup);
  fCls.addEventListener('change', renderFilter);
  fMode.addEventListener('change', renderFilter);

  var printBtn = document.getElementById('bp-print');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

  renderLookup();
  renderFilter();
})();
