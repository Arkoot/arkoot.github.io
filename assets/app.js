/* Site-wide enhancements. Everything works without JS (links, search form); this only adds polish.
   Favorites and recent tools are stored on the visitor's own device (localStorage). Nothing is sent anywhere. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function load(k) { try { var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: ignore */ } }
  var FAV = 'utl.fav', REC = 'utl.recent';
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- theme toggle ---------- */
  var themeBtn = $('#theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = cur === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('utl.theme', next); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- toast ---------- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = doc.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); doc.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  /* ---------- favorites ---------- */
  function isFav(slug) { return load(FAV).indexOf(slug) > -1; }
  function syncStars() {
    $$('.fav').forEach(function (b) {
      var on = isFav(b.getAttribute('data-slug'));
      b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? 'Remove from favorites' : 'Save to favorites';
    });
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.fav');
    if (!b) return;
    e.preventDefault();
    var slug = b.getAttribute('data-slug'), favs = load(FAV), i = favs.indexOf(slug);
    if (i > -1) { favs.splice(i, 1); toast('Removed from favorites'); } else { favs.unshift(slug); toast('Saved to your favorites'); }
    save(FAV, favs); syncStars();
    if (typeof renderMine === 'function') renderMine();
  });

  /* ---------- tool page: remember visit + star button ---------- */
  var slug = doc.body.getAttribute('data-slug');
  if (slug) {
    var rec = load(REC).filter(function (s) { return s !== slug; }); rec.unshift(slug); save(REC, rec.slice(0, 12));
    var row = $('.title-row');
    if (row) {
      var star = doc.createElement('button');
      star.type = 'button'; star.className = 'fav'; star.setAttribute('data-slug', slug); star.setAttribute('aria-label', 'Save to favorites');
      row.appendChild(star); syncStars();
    }
  }

  /* copy buttons on code boxes (connect page) */
  $$('.copy-box').forEach(function (box) {
    var b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Copy';
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(box.querySelector('pre').textContent).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); }, function () { b.textContent = 'Press Ctrl+C'; });
    });
    box.appendChild(b);
  });

  /* count that a tool was used, once per visit and only if analytics is on. Never sends what was typed. */
  var toolBox = doc.querySelector('.tool'), used = false;
  function markUsed(e) {
    if (used || !slug || !e.isTrusted || typeof window.gtag !== 'function') return;
    used = true; window.gtag('event', 'tool_used', { tool: slug });
  }
  if (toolBox) ['input', 'change', 'click'].forEach(function (t) { toolBox.addEventListener(t, function (e) { if (t !== 'click' || e.target.closest('button')) markUsed(e); }); });

  /* ---------- home page ---------- */
  var dataEl = $('#tools-data');
  if (!dataEl) return;
  var tools = [], bySlug = {};
  try { tools = JSON.parse(dataEl.textContent); } catch (e) { return; }
  tools.forEach(function (t) { bySlug[t.s] = t; });

  function makeCard(t) {
    var wrap = doc.createElement('div'); wrap.className = 'card-wrap'; wrap.setAttribute('data-slug', t.s);
    var a = doc.createElement('a'); a.className = 'card'; a.href = t.u;
    var ico = doc.createElement('span'); ico.className = 'ico'; ico.setAttribute('aria-hidden', 'true'); ico.textContent = t.i;
    var body = doc.createElement('span'); body.className = 'card-body';
    var strong = doc.createElement('strong'); strong.textContent = t.n;
    var desc = doc.createElement('span'); desc.className = 'desc'; desc.textContent = t.d;
    body.appendChild(strong); body.appendChild(desc); a.appendChild(ico); a.appendChild(body);
    var fav = doc.createElement('button'); fav.type = 'button'; fav.className = 'fav'; fav.setAttribute('data-slug', t.s);
    fav.setAttribute('aria-label', 'Save ' + t.n + ' to favorites');
    wrap.appendChild(a); wrap.appendChild(fav);
    return wrap;
  }

  /* animated counters */
  $$('[data-count]').forEach(function (el) {
    var target = +el.getAttribute('data-count'), suffix = el.getAttribute('data-suffix') || '';
    if (reduceMotion || !target) { el.textContent = target + suffix; return; }
    var start = null, dur = 900;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0' + suffix; requestAnimationFrame(step);
  });

  /* tool of the day: same tool all day for everyone, changes at local midnight */
  var totd = $('#totd');
  if (totd && tools.length) {
    var day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    var pool = tools.length > 14 ? tools.slice(12) : tools; // skip the 12 already shown under Popular
    var pick = pool[(day * 7) % pool.length];
    $('.totd-ico', totd).textContent = pick.i; $('.totd-name', totd).textContent = pick.n; $('.totd-desc', totd).textContent = pick.d;
    var go = $('.totd-go', totd); go.href = pick.u; totd.hidden = false;
  }

  /* surprise me */
  var sur = $('#surprise');
  if (sur) sur.addEventListener('click', function () {
    var t = tools[Math.floor(Math.random() * tools.length)]; toast('Surprise: ' + t.n); setTimeout(function () { location.href = t.u; }, 450);
  });

  /* your tools: favorites first, then recently used */
  var mine = $('#mine'), mineGrid = $('#mine-grid');
  function renderMine() {
    if (!mine) return;
    var list = [];
    load(FAV).concat(load(REC)).forEach(function (s) { if (bySlug[s] && list.indexOf(s) < 0) list.push(s); });
    mineGrid.textContent = '';
    list.slice(0, 8).forEach(function (s) { mineGrid.appendChild(makeCard(bySlug[s])); });
    mine.hidden = !list.length; syncStars();
  }
  renderMine();

  /* instant search */
  var q = $('#q'), results = $('#results'), resultsGrid = $('#results-grid'), resultsNote = $('#results-note');
  var normal = ['mine', 'focus', 'popular', 'visa-guides', 'all-tools'].map(function (id) { return $('#' + id); });
  var sections = normal.concat([totd]);
  function score(t, words) {
    var name = t.n.toLowerCase(), desc = t.d.toLowerCase(), cat = t.c.toLowerCase(), sl = t.s, total = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], s = 0;
      if (name.indexOf(w) === 0) s = 5; else if (name.indexOf(w) > -1) s = 4; else if (sl.indexOf(w) > -1) s = 3;
      else if (cat.indexOf(w) > -1) s = 2; else if (desc.indexOf(w) > -1) s = 1;
      if (!s) return 0; total += s;
    }
    return total;
  }
  var topResult = null;
  function runSearch() {
    var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) {
      results.hidden = true; topResult = null;
      sections.forEach(function (s) { if (s && s !== mine && s !== totd) s.hidden = false; });
      renderMine(); if (totd && $('.totd-go', totd).href) totd.hidden = false;
      return;
    }
    sections.forEach(function (s) { if (s) s.hidden = true; });
    var found = tools.map(function (t, i) { return { t: t, s: score(t, words), i: i }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.i - b.i; }).slice(0, 24);
    resultsGrid.textContent = '';
    found.forEach(function (x) { resultsGrid.appendChild(makeCard(x.t)); });
    topResult = found.length ? found[0].t : null;
    resultsNote.textContent = found.length
      ? found.length + (found.length === 1 ? ' tool' : ' tools') + ' found. Press Enter to open the first one.'
      : 'No tools match “' + q.value.trim() + '”. Try a simpler word like json, calculator or password.';
    results.hidden = false; syncStars();
  }
  if (q) {
    q.addEventListener('input', runSearch);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && topResult) { e.preventDefault(); location.href = topResult.u; }
      if (e.key === 'Escape') { q.value = ''; runSearch(); }
    });
    doc.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); q.focus(); q.select(); }
    });
    var preset = new URLSearchParams(location.search).get('q');
    if (preset) { q.value = preset; runSearch(); }
  }

  /* category chips */
  var chips = $$('.chip');
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var cat = c.getAttribute('data-cat');
      chips.forEach(function (x) { var on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      $$('#all-tools .cat-sec').forEach(function (s) { s.hidden = cat !== 'all' && s.getAttribute('data-cat') !== cat; });
    });
  });
  syncStars();
})();
