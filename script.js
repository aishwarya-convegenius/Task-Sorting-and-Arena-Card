// Registered now (before saa-kit.js loads) so this page's own gate message runs before the
// kit's shared Next lock; the check itself is set up on DOMContentLoaded below.
document.addEventListener('click', function (e) { if (window.__mc2Gate) { window.__mc2Gate(e); } }, true);

// The card: 8 slides (4 on Side 1 · Sort, 4 on Side 2 · Arena). The footer Back / Next
// buttons move between slides; the side tabs reflect (and jump to) the side the current
// slide belongs to. In-memory state only: nothing is saved or sent anywhere.
document.addEventListener('DOMContentLoaded', function () {
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var tabs = document.querySelectorAll('.side-tab');
  var backBtn = document.getElementById('deck-back');
  var nextBtn = document.getElementById('deck-next');
  var nextLabel = nextBtn.querySelector('.btn-label');
  var restartBtn = document.getElementById('deck-restart');
  var dotsWrap = document.getElementById('deck-dots');
  var count = document.getElementById('deck-count');
  var total = slides.length;
  var current = 0;

  // ---------- state ----------
  var state = { arena: '', answers: {} };
  var QUESTIONS = ['recur', 'source', 'useful', 'safe'];
  var ARENA_PROMPT = {
    'Work or trade': 'Make a checklist of tools and materials for a made-up wiring job. Show it as a table.',
    'Study': 'Turn these made-up notes into a 5-day revision plan. Give one topic for each day.',
    'Life admin': 'Make a checklist of papers for a made-up form. Add one line on why each paper is needed.'
  };

  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function words(s) { return s.split(/\s+/).filter(function (w) { return /\w/.test(w); }).length; }

  slides.forEach(function () { dotsWrap.appendChild(document.createElement('span')); });
  var dots = dotsWrap.querySelectorAll('span');
  function sideOf(i) { return slides[i].getAttribute('data-side'); }

  function show(i) {
    current = Math.max(0, Math.min(total - 1, i));
    slides.forEach(function (slide, n) {
      slide.hidden = n !== current;
      slide.classList.toggle('active', n === current);
    });
    var side = sideOf(current);
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-tab') === side;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    dots.forEach(function (dot, n) {
      dot.classList.toggle('is-done', n < current);
      dot.classList.toggle('is-current', n === current);
    });
    count.textContent = (current + 1) + ' / ' + total;
    backBtn.classList.toggle('is-hidden', current === 0);
    backBtn.disabled = current === 0;
    var last = current === total - 1;
    nextBtn.hidden = last;
    restartBtn.hidden = !last;
    // the last Sort slide leads onto the back of the card
    var flip = !last && sideOf(current) === '1' && sideOf(current + 1) === '2';
    nextLabel.textContent = flip ? 'Turn the card' : 'Next';
    renderSummary();
  }

  backBtn.addEventListener('click', function () { show(current - 1); });
  nextBtn.addEventListener('click', function () { show(current + 1); });
  // Start again: a clean reload clears every answer and every finished activity
  restartBtn.addEventListener('click', function () { window.__mc2Leaving = true; location.reload(); });

  // ---------- gates (slides 5, 6 and 8) ----------
  var gates = $$('.ga-gate');
  function gateOk(g) {
    var kind = g.getAttribute('data-gate');
    if (kind === 'arena') { return !!state.arena; }
    if (kind === 'answers') { return QUESTIONS.every(function (q) { return !!state.answers[q]; }); }
    if (kind === 'card') { return words(val('mc2-task')) >= 3 && words(val('mc2-keep')) >= 3; }
    return true;
  }
  function refreshGates() {
    gates.forEach(function (g) {
      var d = gateOk(g);
      if (d !== g.classList.contains('is-done')) {
        g.classList.toggle('is-done', d);
        if (d) { g.removeAttribute('data-saa-locked'); } else { g.setAttribute('data-saa-locked', ''); }
        if (d) { g.textContent = ''; try { g.dispatchEvent(new CustomEvent('saa:done', { bubbles: true })); } catch (e) {} }
      }
    });
  }
  function blockAt(g) {
    g.textContent = g.getAttribute('data-msg');
    g.classList.remove('ga-shake'); void g.offsetWidth; g.classList.add('ga-shake');
    var f = g.closest('.slide').querySelector('input:placeholder-shown, input');
    if (f && g.getAttribute('data-gate') === 'card') { f.focus(); }
  }
  document.addEventListener('input', refreshGates);
  document.addEventListener('click', function () { setTimeout(refreshGates, 0); });
  // runs before the kit's own Next lock (registered at the top of this file)
  window.__mc2Gate = function (e) {
    if (!(e.target.closest && e.target.closest('#deck-next'))) { return; }
    refreshGates();
    var g = gates.filter(function (x) { return !x.classList.contains('is-done') && x.offsetParent !== null; })[0];
    if (!g) { return; }
    e.preventDefault(); e.stopImmediatePropagation();
    blockAt(g);
  };
  refreshGates();

  // ---------- side tabs ----------
  // Side 2 opens only after Side 1 is finished (every sorting task and stamp done).
  function firstOpenOnSide1() {
    for (var n = 0; n < total; n++) {
      if (sideOf(n) !== '1') { continue; }
      if (slides[n].querySelector('.saa-kit[data-required]:not(.is-done)')) { return n; }
    }
    return -1;
  }
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var side = tab.getAttribute('data-tab');
      if (side === '2') {
        var open = firstOpenOnSide1();
        if (open >= 0) { show(open); return; }
      }
      for (var n = 0; n < total; n++) {
        if (sideOf(n) === side) { show(n); return; }
      }
    });
  });

  // ---------- slide 5: choose one arena ----------
  var choices = $$('.mc2-choice');
  choices.forEach(function (c) {
    c.addEventListener('click', function () {
      choices.forEach(function (o) { o.classList.remove('selected'); o.setAttribute('aria-checked', 'false'); });
      c.classList.add('selected'); c.setAttribute('aria-checked', 'true');
      var changed = state.arena !== c.getAttribute('data-arena');
      state.arena = c.getAttribute('data-arena');
      $$('.mc2-arena-name').forEach(function (n) { n.textContent = state.arena; });
      var p1 = document.getElementById('mc2-p1');
      if (p1) { p1.textContent = ARENA_PROMPT[state.arena]; }
      if (changed) { /* a new arena starts its own 4 answers */
        state.answers = {};
        $$('.mc2-yn button').forEach(function (b) { b.classList.remove('selected'); b.setAttribute('aria-pressed', 'false'); });
        document.getElementById('mc2-verdict').textContent = '';
      }
      refreshGates();
    });
  });

  // ---------- slide 6: 4 questions, Yes or Not yet ----------
  var VERDICT = {
    4: 'All 4 say Yes. This is a strong arena to start with.',
    3: 'Good arena. Watch the one that says Not yet.',
    2: 'Half of the answers say Not yet. Choose a narrower task, or try another arena.',
    1: 'Most answers say Not yet. Try another arena, or make your task smaller.',
    0: 'All 4 say Not yet. Try another arena, or make your task smaller.'
  };
  $$('.mc2-q').forEach(function (row) {
    var q = row.getAttribute('data-q');
    $$('button', row).forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        $$('button', row).forEach(function (o) { o.classList.remove('selected'); o.setAttribute('aria-pressed', 'false'); });
        b.classList.add('selected'); b.setAttribute('aria-pressed', 'true');
        state.answers[q] = b.getAttribute('data-v');
        var all = QUESTIONS.every(function (k) { return !!state.answers[k]; });
        var v = document.getElementById('mc2-verdict');
        if (all) {
          var yes = QUESTIONS.filter(function (k) { return state.answers[k] === 'Yes'; }).length;
          v.textContent = VERDICT[yes];
        } else { v.textContent = ''; }
        refreshGates();
      });
    });
  });

  // ---------- copy buttons (slide 7 prompts, slide 8 card) ----------
  function fallbackCopy(text) {
    var t = document.createElement('textarea');
    t.value = text; t.style.position = 'fixed'; t.style.top = '0'; t.style.left = '0'; t.style.opacity = '0';
    document.body.appendChild(t); t.focus(); t.select();
    try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
    document.body.removeChild(t);
  }
  function copyText(text, btn) {
    function done() {
      var l = btn.querySelector('.cp-l'), old = l.textContent;
      btn.classList.add('copied'); l.textContent = 'Copied';
      setTimeout(function () { btn.classList.remove('copied'); l.textContent = old; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var p = document.getElementById(b.getAttribute('data-copy'));
      if (p && p.textContent.trim()) { copyText(p.textContent.trim(), b); }
    });
  });

  // ---------- slide 8: the arena card ----------
  var LABEL = { recur: 'Recurrence', source: 'Sources', useful: 'Usefulness', safe: 'Safe practice' };
  function cardText() {
    var lines = ['My arena card (AAI-E-MC2-S01-CARD01)', 'Arena: ' + (state.arena || '-')];
    QUESTIONS.forEach(function (q) { lines.push(LABEL[q] + ': ' + (state.answers[q] || '-')); });
    lines.push('My first small task: ' + (val('mc2-task') || '-'));
    lines.push('A decision I keep for myself: ' + (val('mc2-keep') || '-'));
    return lines.join('\n');
  }
  function renderSummary() {
    var dl = document.getElementById('mc2-sum');
    if (!dl) { return; }
    var rows = [['Arena', state.arena || '-']];
    QUESTIONS.forEach(function (q) { rows.push([LABEL[q], state.answers[q] || '-']); });
    rows.push(['First task', val('mc2-task') || '-']);
    rows.push(['I keep', val('mc2-keep') || '-']);
    dl.textContent = '';
    rows.forEach(function (r) {
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
  }
  document.addEventListener('input', renderSummary);
  var cardBtn = document.getElementById('mc2-copy-card');
  var cardMsg = document.getElementById('mc2-card-msg');
  cardBtn.addEventListener('click', function () {
    if (!gateOk(document.querySelector('[data-gate="card"]'))) {
      cardMsg.textContent = 'Fill in both lines first. Use at least 3 words in each.';
      cardMsg.classList.remove('ga-shake'); void cardMsg.offsetWidth; cardMsg.classList.add('ga-shake');
      return;
    }
    cardMsg.textContent = '';
    copyText(cardText(), cardBtn);
  });

  show(0);
});

// ladder picture sits under the slide's own text (the layer has already split each slide)
document.addEventListener('DOMContentLoaded', function () {
  function moveFigs() {
    document.querySelectorAll('.mc2-fig').forEach(function (fig) {
      var s = fig.closest('.slide'), lead = s && s.querySelector('.saa-lead');
      if (lead && fig.parentNode !== lead) { lead.appendChild(fig); }
    });
  }
  moveFigs(); setTimeout(moveFigs, 60); setTimeout(moveFigs, 400);
  // typed work is lost on a refresh: ask first
  window.addEventListener('beforeunload', function (e) {
    if (window.__mc2Leaving) { return; }
    var typed = Array.prototype.some.call(document.querySelectorAll('.mc2-fields input'), function (t) { return t.value.trim(); });
    if (typed) { e.preventDefault(); e.returnValue = ''; }
  });
});

// start screen: the cost ladder above the title (the overlay is built by the layer)
document.addEventListener('DOMContentLoaded', function () {
  setTimeout(function () {
    var mid = document.querySelector('#saa-start .saa-mid');
    if (!mid || mid.querySelector('.mc2-start-hero')) { return; }
    var img = document.createElement('img');
    img.className = 'ga5-start-hero mc2-start-hero';
    img.src = 'assets/diagram-cost-ladder.svg';
    img.alt = 'Error-cost ladder from a small slip to harm to a person or money.';
    mid.insertBefore(img, mid.firstChild);
  }, 0);
});
