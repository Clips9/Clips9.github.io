/* Window Maker Ham Radio Prep — exam simulator (vanilla JS, no dependencies)
 *
 * Modes:
 *   full   — 35 questions: one random question from each of the 35 official groups
 *   quick  — 10 questions: one random question from 10 random groups
 *   drill  — 10 random questions from one subelement (G1–G0)
 *   missed — up to 35 questions from the browser-saved missed list (localStorage)
 */
(function () {
  'use strict';

  var cfgEl = document.getElementById('site-config');
  if (!cfgEl) return;
  var CFG = JSON.parse(cfgEl.textContent);

  var STORE_MISSED = 'wmHamGeneral2027.missed.v1';
  var STORE_HISTORY = 'wmHamGeneral2027.history.v1';
  var SUB_ORDER = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G0'];
  var MODE_INFO = {
    full: { label: 'Full exam' },
    quick: { label: 'Quick quiz' },
    drill: { label: 'Subelement drill' },
    missed: { label: 'Missed-question review' }
  };

  // ---------- DOM ----------
  function $(id) { return document.getElementById(id); }
  var screenStart = $('screen-start');
  var screenQuiz = $('screen-quiz');
  var screenResult = $('screen-result');
  var loadError = $('exam-load-error');
  var modeCards = Array.prototype.slice.call(document.querySelectorAll('.mode-card'));
  var drillPicker = $('drill-picker');
  var drillSub = $('drill-sub');
  var optTimer = $('opt-timer');
  var btnStart = $('btn-start');
  var recentEl = $('recent-attempts');

  var quizModeLabel = $('quiz-mode-label');
  var quizProgressText = $('quiz-progress-text');
  var quizProgressBar = $('quiz-progress-bar');
  var quizTimer = $('quiz-timer');
  var btnSubmitTop = $('btn-submit-top');
  var qId = $('q-id');
  var qGroup = $('q-group');
  var qText = $('q-text');
  var qFigure = $('q-figure');
  var qFigureImg = $('q-figure-img');
  var qFigureCap = $('q-figure-cap');
  var qOptions = $('q-options');
  var btnPrev = $('btn-prev');
  var btnNext = $('btn-next');
  var palette = $('palette');

  var resultHero = $('result-hero');
  var resultBreakdown = $('result-breakdown');
  var resultCta = $('result-cta');
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('#review-filter button'));
  var resultReview = $('result-review');
  var btnRetake = $('btn-retake');
  var btnRedoMissed = $('btn-redo-missed');
  var btnCopy = $('btn-copy');
  var copyStatus = $('copy-status');

  var modal = $('modal');
  var modalTitle = $('modal-title');
  var modalText = $('modal-text');
  var modalOk = $('modal-ok');
  var modalCancel = $('modal-cancel');

  // ---------- state ----------
  var bank = [];
  var byId = {};
  var groupsPresent = [];
  var subNames = {};
  (CFG.subs || []).forEach(function (s) { subNames[s.code] = s.name; });
  var bankLoaded = false;
  var mode = 'full';
  var state = null;
  var modalAction = null;
  var reviewCards = [];
  var currentFilter = 'all';
  var copyTimer = null;

  // ---------- utils ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function sample(arr, n) {
    return shuffle(arr.slice()).slice(0, n);
  }

  function subName(code) {
    return subNames[code] || code;
  }

  function modeLabel() {
    if (state && state.mode === 'drill' && state.sub) return state.sub + ' drill';
    return (MODE_INFO[state ? state.mode : mode] || {}).label || 'Exam';
  }

  // ---------- localStorage ----------
  function getMissed() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE_MISSED) || '[]');
      if (!Array.isArray(a)) return [];
      if (!bankLoaded) return a;
      return a.filter(function (id) { return !!byId[id]; });
    } catch (e) { return []; }
  }

  function setMissed(arr) {
    try { localStorage.setItem(STORE_MISSED, JSON.stringify(arr)); } catch (e) { /* private mode */ }
  }

  function getHistory() {
    try {
      var h = JSON.parse(localStorage.getItem(STORE_HISTORY) || '[]');
      return Array.isArray(h) ? h : [];
    } catch (e) { return []; }
  }

  function addHistory(entry) {
    var h = getHistory();
    h.unshift(entry);
    try { localStorage.setItem(STORE_HISTORY, JSON.stringify(h.slice(0, 10))); } catch (e) { /* ignore */ }
  }

  // ---------- modal ----------
  function openModal(title, text, okLabel, onOk) {
    modalTitle.textContent = title;
    modalText.textContent = text;
    modalOk.textContent = okLabel || 'OK';
    modalAction = onOk || null;
    modal.hidden = false;
    window.setTimeout(function () { modalCancel.focus(); }, 0);
  }

  function closeModal() {
    modal.hidden = true;
    modalAction = null;
  }

  modalOk.addEventListener('click', function () {
    var fn = modalAction;
    closeModal();
    if (fn) fn();
  });
  modalCancel.addEventListener('click', closeModal);
  modal.addEventListener('click', function (ev) { if (ev.target === modal) closeModal(); });

  // ---------- screens ----------
  function showScreen(name) {
    screenStart.hidden = name !== 'start';
    screenQuiz.hidden = name !== 'quiz';
    screenResult.hidden = name !== 'result';
    document.body.classList.toggle('exam-running', name !== 'start');
  }

  // ---------- start screen ----------
  function updateMissedCard() {
    var card = document.querySelector('.mode-card[data-mode="missed"]');
    if (!card) return;
    var n = getMissed().length;
    var desc = card.querySelector('.mode-desc');
    if (n === 0) {
      card.disabled = true;
      card.setAttribute('aria-disabled', 'true');
      if (desc) desc.textContent = 'No missed questions saved in this browser yet. Take any exam or drill and wrong answers are saved here automatically.';
    } else {
      card.disabled = false;
      card.removeAttribute('aria-disabled');
      if (desc) desc.textContent = n + ' question' + (n === 1 ? '' : 's') + ' saved from your last attempts. Up to 35 are drawn for a focused review. Correct answers are removed automatically.';
    }
    if (mode === 'missed' && n === 0) setMode('full');
    updateStartLabel();
  }

  function setMode(m) {
    mode = m;
    modeCards.forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.mode === m ? 'true' : 'false');
    });
    drillPicker.hidden = m !== 'drill';
    updateStartLabel();
  }

  function updateStartLabel() {
    var label = 'Start the 35-question exam';
    if (mode === 'quick') label = 'Start the 10-question quiz';
    else if (mode === 'drill') label = 'Start the ' + (drillSub ? drillSub.value : 'G1') + ' drill (10 questions)';
    else if (mode === 'missed') {
      var n = Math.min(35, getMissed().length);
      label = 'Review ' + n + ' missed question' + (n === 1 ? '' : 's');
    }
    btnStart.textContent = label;
    btnStart.disabled = !bankLoaded || (mode === 'missed' && getMissed().length === 0);
  }

  function renderRecent() {
    var h = getHistory();
    if (!h.length) { recentEl.hidden = true; recentEl.innerHTML = ''; return; }
    recentEl.hidden = false;
    var rows = h.slice(0, 5).map(function (e) {
      var d = new Date(e.ts);
      var dtext = isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      var label = MODE_INFO[e.mode] ? MODE_INFO[e.mode].label : String(e.mode || '');
      if (e.mode === 'drill' && e.sub) label = e.sub + ' drill';
      var verdict = '';
      if (e.mode === 'full') verdict = e.passed ? ' · Pass' : ' · Not yet';
      return '<li>' + esc(label) + ' — <strong>' + e.score + '/' + e.total + '</strong> (' + e.pct + '%)' + verdict +
        (dtext ? ' · <span class="tiny">' + esc(dtext) + '</span>' : '') + '</li>';
    });
    recentEl.innerHTML = '<h2>Your recent attempts (saved in this browser)</h2><ul>' + rows.join('') + '</ul>';
  }

  // ---------- building a quiz ----------
  function buildQuestions(m, sub) {
    if (m === 'full') {
      var qs = groupsPresent.map(function (g) {
        var pool = bank.filter(function (q) { return q.g === g; });
        return pool[Math.floor(Math.random() * pool.length)];
      });
      return shuffle(qs);
    }
    if (m === 'quick') {
      return sample(groupsPresent, 10).map(function (g) {
        var pool = bank.filter(function (q) { return q.g === g; });
        return pool[Math.floor(Math.random() * pool.length)];
      });
    }
    if (m === 'drill') {
      var sp = bank.filter(function (q) { return q.s === sub; });
      return sample(sp, Math.min(10, sp.length));
    }
    if (m === 'missed') {
      var ids = getMissed();
      var mp = bank.filter(function (q) { return ids.indexOf(q.id) >= 0; });
      return sample(mp, Math.min(35, mp.length));
    }
    return [];
  }

  function startMode(m) {
    if (!bankLoaded) return;
    if (m === 'missed' && getMissed().length === 0) { updateMissedCard(); return; }
    var sub = m === 'drill' ? drillSub.value : null;
    var qs = buildQuestions(m, sub);
    if (!qs.length) return;
    stopTimer();
    var items = qs.map(function (q) {
      var order = [0, 1, 2, 3];
      shuffle(order);
      return { q: q, order: order };
    });
    state = {
      mode: m,
      sub: sub,
      items: items,
      answers: new Array(items.length).fill(null),
      idx: 0,
      timerOn: false,
      timerRemaining: 0,
      timerHandle: null,
      endedByTimer: false,
      startedAt: Date.now(),
      submitted: false,
      result: null
    };
    // palette
    palette.innerHTML = '';
    items.forEach(function (_, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(i + 1);
      b.setAttribute('aria-label', 'Go to question ' + (i + 1));
      b.addEventListener('click', function () { state.idx = i; renderQuestion(); });
      palette.appendChild(b);
    });
    if (optTimer && optTimer.checked) {
      startTimer(m === 'full' ? 3600 : 900);
    } else {
      state.timerOn = false;
      quizTimer.hidden = true;
    }
    showScreen('quiz');
    renderQuestion();
    window.scrollTo(0, 0);
  }

  // ---------- timer ----------
  function stopTimer() {
    if (state && state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function startTimer(seconds) {
    state.timerOn = true;
    state.timerRemaining = seconds;
    quizTimer.hidden = false;
    renderTimer();
    state.timerHandle = window.setInterval(function () {
      if (!state || state.submitted) return;
      state.timerRemaining -= 1;
      if (state.timerRemaining <= 0) {
        state.timerRemaining = 0;
        renderTimer();
        stopTimer();
        state.endedByTimer = true;
        submitExam(true);
      } else {
        renderTimer();
      }
    }, 1000);
  }

  function renderTimer() {
    var s = Math.max(0, state.timerRemaining);
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    quizTimer.textContent = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    quizTimer.classList.toggle('low', s <= 300);
  }

  // ---------- rendering the quiz ----------
  function renderQuestion() {
    if (!state) return;
    var it = state.items[state.idx];
    qId.textContent = it.q.id;
    qGroup.textContent = it.q.g + ' · ' + subName(it.q.s);
    qText.textContent = it.q.q;

    if (it.q.f) {
      qFigure.hidden = false;
      qFigureImg.src = CFG.root + 'assets/figures/' + it.q.f + '.svg';
      qFigureImg.alt = 'Figure ' + it.q.f + ' — NCVEC 2027–2031 General Class diagram';
      qFigureCap.innerHTML = 'Figure ' + esc(it.q.f) + ' — <a href="' + esc(CFG.root + 'diagrams/' + it.q.f.toLowerCase() + '/') + '" target="_blank" rel="noopener">open the diagram and component key</a>';
    } else {
      qFigure.hidden = true;
      qFigureImg.removeAttribute('src');
      qFigureCap.textContent = '';
    }

    var html = '';
    for (var pos = 0; pos < 4; pos++) {
      var oi = it.order[pos];
      var sel = state.answers[state.idx] === oi;
      html += '<button type="button" class="option' + (sel ? ' selected' : '') + '" data-pos="' + pos + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
        '<span class="letter">' + 'ABCD'.charAt(pos) + '</span>' +
        '<span class="otext">' + esc(it.q.o[oi]) + '</span></button>';
    }
    qOptions.innerHTML = html;
    Array.prototype.slice.call(qOptions.querySelectorAll('.option')).forEach(function (b) {
      b.addEventListener('click', function () { selectOption(parseInt(b.dataset.pos, 10)); });
    });

    var n = state.items.length;
    quizProgressText.textContent = 'Question ' + (state.idx + 1) + ' of ' + n;
    quizProgressBar.style.width = ((state.idx + 1) / n * 100) + '%';
    btnPrev.disabled = state.idx === 0;
    btnNext.textContent = state.idx === n - 1 ? 'Finish & see score' : 'Next →';
    quizModeLabel.textContent = modeLabel();
    if (state.timerOn) renderTimer();
    updatePalette();
  }

  function selectOption(pos) {
    if (!state || pos < 0 || pos > 3) return;
    var it = state.items[state.idx];
    state.answers[state.idx] = it.order[pos];
    Array.prototype.slice.call(qOptions.querySelectorAll('.option')).forEach(function (b) {
      var on = parseInt(b.dataset.pos, 10) === pos;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updatePalette();
  }

  function updatePalette() {
    var btns = palette.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('answered', state.answers[i] !== null);
      btns[i].classList.toggle('current', i === state.idx);
      if (i === state.idx) btns[i].setAttribute('aria-current', 'true');
      else btns[i].removeAttribute('aria-current');
    }
  }

  function goNext() {
    if (!state) return;
    if (state.idx < state.items.length - 1) {
      state.idx += 1;
      renderQuestion();
    } else {
      requestSubmit();
    }
  }

  function goPrev() {
    if (!state || state.idx === 0) return;
    state.idx -= 1;
    renderQuestion();
  }

  function requestSubmit() {
    if (!state || state.submitted) return;
    var unanswered = state.answers.filter(function (a) { return a === null; }).length;
    if (unanswered > 0) {
      openModal(
        'Submit your answers?',
        'You have ' + unanswered + ' unanswered question' + (unanswered === 1 ? '' : 's') + '. Unanswered questions are scored as wrong.',
        'Submit anyway',
        function () { submitExam(false); }
      );
    } else {
      submitExam(false);
    }
  }

  // ---------- grading & results ----------
  function submitExam(auto) {
    if (!state || state.submitted) return;
    state.submitted = true;
    stopTimer();

    var n = state.items.length;
    var score = 0;
    var missed = getMissed();
    var missedSet = {};
    missed.forEach(function (id) { missedSet[id] = true; });

    state.items.forEach(function (it, i) {
      var ok = state.answers[i] === it.q.a;
      if (ok) {
        score += 1;
        delete missedSet[it.q.id];
      } else {
        missedSet[it.q.id] = true;
      }
    });
    setMissed(Object.keys(missedSet));

    var pct = Math.round(score / n * 100);
    var passed = state.mode === 'full' ? score >= CFG.passScore : null;
    state.result = { score: score, total: n, pct: pct, passed: passed };

    addHistory({ mode: state.mode, sub: state.sub || '', score: score, total: n, pct: pct, passed: passed, ts: Date.now() });
    renderResult();
    showScreen('result');
    window.scrollTo(0, 0);
    if (auto) copyStatus.textContent = '';
  }

  function renderResult() {
    var r = state.result;
    var cls = r.passed === true ? 'pass' : r.passed === false ? 'fail' : '';
    var kicker = modeLabel() + ' · ' + r.total + ' questions';
    var pill = r.pct + '%';
    if (r.passed === true) pill = 'PASS';
    else if (r.passed === false) pill = 'NOT YET';
    if (r.passed === null) pill = 'COMPLETE';

    var msg = '';
    if (state.mode === 'full') {
      if (r.passed) {
        msg = 'You scored ' + r.pct + '%. The real General Class exam needs ' + CFG.passScore + ' of ' + CFG.total + ' correct (74%) — this attempt clears the bar.';
      } else {
        var short = CFG.passScore - r.score;
        msg = 'You scored ' + r.pct + '%. You need ' + CFG.passScore + ' of ' + CFG.total + ' correct (74%) to pass — you were ' + short + ' question' + (short === 1 ? '' : 's') + ' short. Review every miss below, then try again.';
      }
    } else if (state.mode === 'quick') {
      msg = 'A ten-question warm-up: one random question from each of 10 question groups. The real exam is 35 questions with a pass mark of 26 — take the full exam when you are ready.';
    } else if (state.mode === 'drill') {
      msg = 'Ten random questions from subelement ' + esc(state.sub || '') + ' (' + esc(subName(state.sub || '')) + '). Wrong answers stay in your missed list until you get them right.';
    } else {
      msg = 'You reviewed your saved missed questions. Questions you got right were removed from the list; anything still wrong stays in it for next time.';
    }
    if (state.endedByTimer) msg = 'Time ran out — your answers were submitted automatically. ' + msg;

    resultHero.className = 'result-hero' + (cls ? ' ' + cls : '');
    resultHero.innerHTML =
      '<p class="result-kicker">' + esc(kicker) + '</p>' +
      '<div class="result-top"><span class="score-big">' + r.score + ' / ' + r.total + '</span>' +
      '<span class="verdict-pill' + (cls ? ' ' + cls : '') + '">' + esc(pill) + '</span>' +
      '<span class="tiny">' + r.pct + '% correct</span></div>' +
      '<p class="result-msg">' + esc(msg) + '</p>';

    // breakdown by subelement
    var rows = [];
    SUB_ORDER.forEach(function (s) {
      var tot = 0, cor = 0;
      state.items.forEach(function (it, i) {
        if (it.q.s === s) {
          tot += 1;
          if (state.answers[i] === it.q.a) cor += 1;
        }
      });
      if (tot) rows.push({ code: s, name: subName(s), cor: cor, tot: tot });
    });
    var trows = rows.map(function (x) {
      var p = Math.round(x.cor / x.tot * 100);
      return '<tr><td><strong>' + esc(x.code) + '</strong> · ' + esc(x.name) + '</td>' +
        '<td class="num">' + x.cor + ' / ' + x.tot + '</td>' +
        '<td style="min-width:90px"><div class="bar" aria-hidden="true"><span style="width:' + p + '%"></span></div></td></tr>';
    }).join('');
    resultBreakdown.innerHTML = '<h2>By subelement</h2><div class="table-wrap"><table class="breakdown-table"><thead><tr><th>Subelement</th><th class="num">Correct</th><th>Score</th></tr></thead><tbody>' + trows + '</tbody></table></div>';

    // CTA
    resultCta.innerHTML = ctaHtml(r.passed);

    // review
    renderReview();
    btnRedoMissed.hidden = getMissed().length === 0;
    btnRedoMissed.textContent = 'Practice ' + Math.min(35, getMissed().length) + ' missed question' + (Math.min(35, getMissed().length) === 1 ? '' : 's');
    copyStatus.textContent = '';
    btnCopy.textContent = 'Copy my result';
  }

  function ctaHtml(passed) {
    var g = CFG.generalBook;
    var cs = CFG.cheatSheet;
    var t = CFG.technicianBook;
    var head;
    if (state.mode === 'full') {
      head = passed
        ? 'Passed! Want the reasons behind every answer, plus 3 full practice tests?'
        : 'Review each miss — get the full explanation, a memory hook, and the trap for every question.';
    } else {
      head = 'Every question explained in plain English — with a memory hook and trap warning.';
    }
    var reviewNote = g.status === 'live' ? '' : '<p class="tiny">Coming soon on Amazon — in final review. These links go live when the listing is published.</p>';
    var csBtn = cs.url
      ? '<a class="btn btn-primary btn-small" href="' + esc(cs.url) + '" target="_blank" rel="noopener" data-outbound="gumroad" data-placement="exam-result-cheat" data-utm-content="' + esc(cs.utmContent || 'exam') + '">Get the cheat sheet — ' + esc(cs.price) + '</a>'
      : '<span class="btn btn-disabled btn-small" aria-disabled="true">Cheat sheet — coming soon</span>';
    return '' +
      '<h2>' + esc(head) + '</h2>' +
      '<div class="cta-product">' +
        '<h3>' + esc(g.title) + '</h3>' +
        '<p>' + esc(g.subtitle) + '</p>' +
        '<div class="cta-row">' +
          '<a class="btn btn-primary btn-small" href="' + esc(g.kindleUrl) + '" target="_blank" rel="noopener" data-outbound="amazon" data-asin="' + esc(g.kindleAsin || '') + '" data-placement="exam-result-general-kindle">Kindle · ' + esc(g.kindlePrice) + '</a>' +
          '<a class="btn btn-ghost btn-small" href="' + esc(g.paperbackUrl) + '" target="_blank" rel="noopener" data-outbound="amazon" data-asin="' + esc(g.paperbackAsin || '') + '" data-placement="exam-result-general-paperback">Paperback · ' + esc(g.paperbackPrice) + '</a>' +
        '</div>' + reviewNote +
      '</div>' +
      '<div class="cta-product">' +
        '<h3>' + esc(cs.title) + ' — ' + esc(cs.price) + '</h3>' +
        '<p>' + esc(cs.subtitle) + '</p>' +
        '<div class="cta-row">' + csBtn + '</div>' +
      '</div>' +
      '<div class="cta-product"><p>Upgrading from Technician? <a href="' + esc(t.kindleUrl) + '" target="_blank" rel="noopener" data-outbound="amazon" data-asin="' + esc(t.kindleAsin || '') + '" data-placement="exam-result-technician-kindle">' + esc(t.shortTitle) + ' →</a></p></div>';
  }

  function renderReview() {
    var n = state.items.length;
    var wrongCount = 0;
    state.items.forEach(function (it, i) {
      if (state.answers[i] !== it.q.a) wrongCount += 1;
    });

    var html = '';
    state.items.forEach(function (it, i) {
      var q = it.q;
      var user = state.answers[i];
      var isCorrect = user === q.a;
      var figHtml = '';
      if (q.f) {
        figHtml = '<figure class="q-figure"><img src="' + esc(CFG.root + 'assets/figures/' + q.f + '.svg') + '" alt="Figure ' + esc(q.f) + '" loading="lazy"></figure>';
      }
      var opts = '';
      for (var pos = 0; pos < 4; pos++) {
        var oi = it.order[pos];
        var cls = '';
        var tag = '';
        if (oi === q.a) { cls = 'correct'; tag = '<span class="option-tag ok">Correct answer</span>'; }
        if (oi === user && oi !== q.a) { cls = 'wrong'; tag = '<span class="option-tag bad">Your answer</span>'; }
        if (oi === user && oi === q.a) { tag = '<span class="option-tag ok">Your answer — correct</span>'; }
        opts += '<li class="' + cls + '"><span class="ol">' + 'ABCD'.charAt(pos) + '</span><span>' + esc(q.o[oi]) + '</span>' + tag + '</li>';
      }
      var statusTag = isCorrect
        ? '<span class="option-tag ok">Correct</span>'
        : (user === null ? '<span class="option-tag bad">Unanswered</span>' : '<span class="option-tag bad">Missed</span>');
      var refs = q.r ? '<p class="bookhint">FCC rule: ' + esc(q.r) + '</p>' : '';
      var poolHref = CFG.root + 'pool/' + q.s.toLowerCase() + '/#' + q.id;
      html += '<article class="review-card ' + (isCorrect ? 'ok' : 'bad') + '" data-missed="' + (isCorrect ? '0' : '1') + '">' +
        '<div class="review-head"><span class="qid">' + esc(q.id) + '</span>' +
        '<span class="badge badge-soft">' + esc(q.g) + ' · ' + esc(subName(q.s)) + '</span>' + statusTag + '</div>' +
        '<p class="review-q">' + esc(q.q) + '</p>' + figHtml +
        '<ul class="review-opts">' + opts + '</ul>' +
        '<div class="review-explain"><p class="exp">' + esc(q.e) + '</p>' + refs + '</div>' +
        '<p class="review-links"><a href="' + esc(poolHref) + '">Open ' + esc(q.id) + ' in the question pool →</a> · ' +
        '<a href="' + esc(CFG.root + 'study-guide/') + '">Full explanation, memory hook &amp; trap in the book →</a></p>' +
        '</article>';
    });
    resultReview.innerHTML = html;
    reviewCards = Array.prototype.slice.call(resultReview.querySelectorAll('.review-card'));

    // filter state
    currentFilter = wrongCount > 0 ? 'missed' : 'all';
    filterBtns.forEach(function (b) {
      if (b.dataset.filter === 'all') b.textContent = 'All (' + n + ')';
      if (b.dataset.filter === 'missed') b.textContent = 'Missed (' + wrongCount + ')';
      b.setAttribute('aria-pressed', b.dataset.filter === currentFilter ? 'true' : 'false');
      b.disabled = b.dataset.filter === 'missed' && wrongCount === 0;
    });
    applyReviewFilter();
  }

  function applyReviewFilter() {
    reviewCards.forEach(function (c) {
      c.hidden = currentFilter === 'missed' && c.dataset.missed === '0';
    });
  }

  filterBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      currentFilter = b.dataset.filter;
      filterBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      applyReviewFilter();
    });
  });

  // ---------- copy result ----------
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function toast(text) {
    copyStatus.textContent = text;
    if (copyTimer) window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(function () { copyStatus.textContent = ''; }, 2600);
  }

  btnCopy.addEventListener('click', function () {
    if (!state || !state.result) return;
    var r = state.result;
    var verdict = r.passed === true ? ' — passed!' : (r.passed === false ? ' — not yet, keep practicing.' : '.');
    var text = 'I scored ' + r.score + '/' + r.total + ' (' + r.pct + '%) on the free Ham Radio General Class 2027–2031 practice test' + verdict + ' ' + CFG.siteUrl;
    function done(ok) { toast(ok ? 'Copied to clipboard' : 'Copy failed — select and copy the score above'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  });

  // ---------- navigation & events ----------
  btnStart.addEventListener('click', function () { startMode(mode); });
  btnPrev.addEventListener('click', goPrev);
  btnNext.addEventListener('click', goNext);
  btnSubmitTop.addEventListener('click', requestSubmit);

  modeCards.forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.disabled) return;
      setMode(b.dataset.mode);
      if (mode === 'drill' && drillSub) drillSub.focus();
    });
  });
  if (drillSub) drillSub.addEventListener('change', updateStartLabel);

  btnRetake.addEventListener('click', function () {
    stopTimer();
    state = null;
    showScreen('start');
    setMode(mode === 'missed' ? 'full' : mode);
    renderRecent();
    updateMissedCard();
    window.scrollTo(0, 0);
  });

  btnRedoMissed.addEventListener('click', function () {
    if (getMissed().length === 0) return;
    stopTimer();
    state = null;
    showScreen('start');
    setMode('missed');
    startMode('missed');
  });

  document.addEventListener('keydown', function (ev) {
    if (!modal.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeModal(); }
      return;
    }
    if (!state || screenQuiz.hidden) return;
    var tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = ev.key;
    var lower = key.length === 1 ? key.toLowerCase() : key;

    if (lower === 'a' || lower === 'b' || lower === 'c' || lower === 'd') {
      selectOption('abcd'.indexOf(lower));
      ev.preventDefault();
      return;
    }
    if (key === '1' || key === '2' || key === '3' || key === '4') {
      selectOption(parseInt(key, 10) - 1);
      ev.preventDefault();
      return;
    }
    if (key === 'Enter') {
      // let a focused button (option, palette, nav) handle Enter natively
      if (tag === 'BUTTON' || tag === 'A') return;
      goNext();
      ev.preventDefault();
      return;
    }
    if (key === 'ArrowRight') { goNext(); ev.preventDefault(); return; }
    if (key === 'ArrowLeft') { goPrev(); ev.preventDefault(); return; }
  });

  // ---------- load data ----------
  function showLoadError(err) {
    if (loadError) {
      loadError.hidden = false;
      loadError.textContent = 'We could not load the question bank (' + (err && err.message ? err.message : 'network error') +
        '). Check your connection and reload this page — the full question pool is also available as static pages at /pool/.';
    }
    btnStart.disabled = true;
  }

  function loadBank(done) {
    if (!window.fetch) { showLoadError(new Error('browser not supported')); return; }
    fetch(CFG.dataUrl, { cache: 'force-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        bank = data.questions || [];
        bank.forEach(function (q) { byId[q.id] = q; });
        groupsPresent = [];
        bank.forEach(function (q) { if (groupsPresent.indexOf(q.g) < 0) groupsPresent.push(q.g); });
        bankLoaded = true;
        done();
      })
      .catch(function (err) { showLoadError(err); });
  }

  loadBank(function () {
    btnStart.disabled = false;
    var hash = (location.hash || '').toLowerCase();
    if (hash === '#quick') {
      setMode('quick');
      startMode('quick');
    } else if (hash === '#full') {
      setMode('full');
      startMode('full');
    } else if (hash === '#missed' && getMissed().length > 0) {
      setMode('missed');
      startMode('missed');
    } else if (hash === '#drill') {
      setMode('drill');
      if (drillSub) drillSub.focus();
    } else {
      setMode('full');
    }
    renderRecent();
    updateMissedCard();
  });
})();
