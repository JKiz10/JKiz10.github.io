/* JKD Materio client guide: chapter navigation, contents overlay, lightbox,
   checklist, tabs and the payment-fee calculator. No dependencies. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHECKLIST_KEY = 'jkd-materio-checklist';
  const ACH_RATE = 0.008;
  const ACH_CAP = 30;
  const CARD_RATE = 0.0365;

  const chapters = $$('.chapter');
  const ids = chapters.map((c) => c.id);
  const bar = $('#bar');
  const progress = $('#progress');
  let current = -1;

  /* ---------- build the two contents lists and the up-next cards ---------- */
  function chapterInfo(sec) {
    return { id: sec.id, num: sec.dataset.num, title: sec.dataset.title, thumb: sec.dataset.thumb };
  }

  function buildIndex() {
    const list = $('#index');
    const toc = $('#toc-list');
    const photos = $('#toc-photo');
    chapters.forEach((sec, i) => {
      const c = chapterInfo(sec);
      const img = document.createElement('img');
      img.src = c.thumb;
      img.alt = '';
      img.loading = 'lazy';
      img.dataset.for = c.id;
      photos.append(img);

      const tocItem = document.createElement('li');
      tocItem.innerHTML = `<a href="#${c.id}"><span class="numeral">${c.num || '&middot;'}</span><span class="t"></span></a>`;
      $('.t', tocItem).textContent = c.title;
      toc.append(tocItem);

      if (i === 0) return;
      const row = document.createElement('li');
      row.innerHTML = `<a href="#${c.id}"><span class="numeral">${c.num}</span><span class="t"></span><span class="thumb"><img src="${c.thumb}" alt="" loading="lazy"></span></a>`;
      $('.t', row).textContent = c.title;
      list.append(row);
    });
    $$('a', toc).forEach((a) => {
      const show = () => showTocPhoto(a.hash.slice(1));
      a.addEventListener('mouseenter', show);
      a.addEventListener('focus', show);
    });
  }

  function buildNext() {
    chapters.forEach((sec, i) => {
      const nav = $('.next', sec);
      if (!nav) return;
      const prev = chapters[i - 1];
      const next = chapters[i + 1];
      const card = (target, dir) => {
        const c = chapterInfo(target);
        const a = document.createElement('a');
        a.href = `#${c.id}`;
        a.className = dir;
        const label = dir === 'fwd' ? 'Up next' : 'Previous';
        const name = c.num ? `${c.num}. ${c.title}` : 'The cover';
        a.innerHTML = `<span class="thumb"><img src="${c.thumb}" alt="" loading="lazy"></span><span><small>${label}</small><span class="t"></span></span>`;
        $('.t', a).textContent = name;
        return a;
      };
      if (prev) nav.append(card(prev, 'prev'));
      if (next) nav.append(card(next, 'fwd'));
      else {
        const a = document.createElement('a');
        a.href = '#top';
        a.className = 'fwd';
        a.innerHTML = '<span class="thumb"><img src="img/cover.webp" alt="" loading="lazy"></span><span><small>Finished</small><span class="t">Back to the cover</span></span>';
        nav.append(a);
      }
    });
  }

  /* ---------- chapter switching ---------- */
  function updateBar() {
    const onCover = current === 0 && scrollY < innerHeight * 0.8;
    bar.classList.toggle('clear', onCover);
    const max = document.documentElement.scrollHeight - innerHeight;
    const pct = max > 0 ? Math.min(1, scrollY / max) : 0;
    progress.style.transform = `scaleX(${pct})`;
  }

  function setWhere(sec) {
    const c = chapterInfo(sec);
    $('#where-num').textContent = c.num ? `${c.num} / VIII` : '';
    $('#where-title').textContent = c.num ? c.title : 'Materio client guide';
    document.title = c.num ? `${c.title} · Materio client guide` : 'Your Materio client guide';
    $$('#toc-list a').forEach((a) => {
      if (a.hash === `#${c.id}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function render(index, scrollTarget) {
    chapters.forEach((sec, i) => sec.classList.toggle('is-on', i === index));
    current = index;
    setWhere(chapters[index]);
    const target = scrollTarget && scrollTarget !== chapters[index] ? scrollTarget : null;
    if (target) target.scrollIntoView({ block: 'start' });
    else scrollTo(0, 0);
    updateBar();
  }

  function goTo(id, { push = true } = {}) {
    let target = document.getElementById(id);
    let sec = target ? target.closest('.chapter') : null;
    if (!sec) { sec = chapters[0]; target = null; }
    const index = chapters.indexOf(sec);
    if (push) history.pushState(null, '', `#${id || 'top'}`);
    if (index === current) {
      if (target && target !== sec) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      else scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    const swap = () => render(index, target);
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(swap);
    else {
      swap();
      if (!reduceMotion) chapters[index].classList.add('fade-in');
      setTimeout(() => chapters[index].classList.remove('fade-in'), 800);
    }
  }

  function step(dir) {
    const next = current + dir;
    if (next < 0 || next >= chapters.length) return;
    goTo(ids[next]);
  }

  function initRouting() {
    document.body.classList.add('paged');
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.hash.slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      closeToc();
      goTo(id);
    });
    addEventListener('popstate', () => goTo(location.hash.slice(1), { push: false }));
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
      if ($('#toc').classList.contains('open') || $('#zoom').classList.contains('open')) return;
      if (e.target.closest('input,textarea,select,[role=tab]')) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    });
    addEventListener('scroll', () => requestAnimationFrame(updateBar), { passive: true });
    addEventListener('resize', updateBar);
    const start = location.hash.slice(1);
    const startEl = start && document.getElementById(start);
    const sec = startEl ? startEl.closest('.chapter') : chapters[0];
    render(chapters.indexOf(sec), startEl);
  }

  /* ---------- contents overlay ---------- */
  let lastFocus = null;
  function showTocPhoto(id) {
    $$('#toc-photo img').forEach((img) => img.classList.toggle('show', img.dataset.for === id));
  }
  function openToc() {
    const toc = $('#toc');
    lastFocus = document.activeElement;
    showTocPhoto(ids[current] === 'top' ? 'top' : ids[current]);
    toc.inert = false;
    toc.classList.add('open');
    $('#open-toc').setAttribute('aria-expanded', 'true');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => ($('#toc-list a[aria-current]') || $('#toc-list a')).focus({ preventScroll: true }), 60);
  }
  function closeToc() {
    const toc = $('#toc');
    if (!toc.classList.contains('open')) return;
    toc.classList.remove('open');
    toc.inert = true;
    $('#open-toc').setAttribute('aria-expanded', 'false');
    document.documentElement.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function initToc() {
    $('#open-toc').addEventListener('click', openToc);
    $('#close-toc').addEventListener('click', closeToc);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeToc(); closeZoom(); } });
  }

  /* ---------- lightbox ---------- */
  let zoomFrom = null;
  function openZoom(btn) {
    const img = $('img', btn);
    const cap = btn.closest('figure')?.querySelector('figcaption');
    const zoom = $('#zoom');
    zoomFrom = btn;
    $('#zoom-img').src = img.currentSrc || img.src;
    $('#zoom-img').alt = img.alt;
    $('#zoom-cap').textContent = cap ? cap.textContent : '';
    zoom.inert = false;
    zoom.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
    $('#zoom-close').focus({ preventScroll: true });
  }
  function closeZoom() {
    const zoom = $('#zoom');
    if (!zoom.classList.contains('open')) return;
    zoom.classList.remove('open');
    zoom.inert = true;
    document.documentElement.style.overflow = '';
    if (zoomFrom) zoomFrom.focus({ preventScroll: true });
  }
  function initZoom() {
    $$('.frame').forEach((btn) => btn.addEventListener('click', () => openZoom(btn)));
    $('#zoom-close').addEventListener('click', closeZoom);
    $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') closeZoom(); });
  }

  /* ---------- checklist ---------- */
  function readChecklist() {
    try { return JSON.parse(localStorage.getItem(CHECKLIST_KEY)) || {}; } catch { return {}; }
  }
  function initChecklist() {
    const boxes = $$('#checklist input[type=checkbox]');
    const saved = readChecklist();
    const sync = () => {
      const done = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => b.closest('li').classList.toggle('done', b.checked));
      $('#meter').style.width = `${(done / boxes.length) * 100}%`;
      $('#meter-text').textContent = done === boxes.length ? 'All set. Welcome in.' : `${done} of ${boxes.length}`;
    };
    boxes.forEach((b) => {
      b.checked = Boolean(saved[b.id]);
      b.addEventListener('change', () => {
        const state = Object.fromEntries(boxes.map((x) => [x.id, x.checked]));
        try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(state)); } catch { /* storage blocked: progress just is not kept */ }
        sync();
      });
    });
    sync();
  }

  /* ---------- tabs ---------- */
  function initTabs() {
    $$('[data-tabs]').forEach((list) => {
      const tabs = $$('[role=tab]', list);
      const select = (tab, focus) => {
        tabs.forEach((t) => {
          const on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
        });
        if (focus) tab.focus();
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => select(t, false));
        t.addEventListener('keydown', (e) => {
          const moves = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
          if (e.key in moves) { e.preventDefault(); select(tabs[(i + moves[e.key] + tabs.length) % tabs.length], true); }
          if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
          if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
        });
      });
    });
  }

  /* ---------- fee calculator ---------- */
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  function initFees() {
    const input = $('#fee-amount');
    const rows = $('#fee-rows');
    const methods = [
      { name: 'Zelle', fee: () => 0 },
      { name: 'Check', fee: () => 0 },
      { name: 'ACH', fee: (a) => Math.min(a * ACH_RATE, ACH_CAP) },
      { name: 'Card', fee: (a) => a * CARD_RATE },
    ];
    rows.innerHTML = methods.map((m) => `<div class="row"><span>${m.name}</span><div class="track"><div class="fill"></div></div><b></b></div>`).join('');
    const update = () => {
      const amount = Math.max(0, parseFloat(input.value.replace(/[^0-9.]/g, '')) || 0);
      const fees = methods.map((m) => m.fee(amount));
      const top = Math.max(...fees, 1);
      $$('.row', rows).forEach((row, i) => {
        $('.fill', row).style.width = `${(fees[i] / top) * 100}%`;
        $('b', row).textContent = fees[i] === 0 ? 'No fee' : money.format(fees[i]);
      });
    };
    input.addEventListener('input', update);
    input.addEventListener('blur', () => {
      const n = parseFloat(input.value.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(n)) input.value = n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    });
    update();
  }

  /* ---------- copy Zelle email ---------- */
  function initCopy() {
    $$('[data-copy]').forEach((btn) => {
      const label = btn.textContent;
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          btn.textContent = 'Copied';
        } catch {
          btn.textContent = btn.dataset.copy;
        }
        setTimeout(() => { btn.textContent = label; }, 2200);
      });
    });
  }

  /* ---------- PDF link: hide it where the file is not hosted ---------- */
  function checkPdf() {
    const link = $('#pdf-link');
    fetch(link.getAttribute('href'), { method: 'HEAD' })
      .then((r) => { if (!r.ok) link.hidden = true; })
      .catch(() => { link.hidden = true; });
  }

  /* ---------- intro curtain ---------- */
  function lift() {
    const curtain = $('#curtain');
    const done = () => {
      document.documentElement.classList.add('ready');
      curtain.classList.add('gone');
    };
    if (reduceMotion || location.hash.length > 1) { done(); return; }
    curtain.addEventListener('click', done, { once: true });
    setTimeout(() => {
      curtain.classList.add('up');
      document.documentElement.classList.add('ready');
      setTimeout(() => curtain.classList.add('gone'), 1300);
    }, 650);
  }

  buildIndex();
  buildNext();
  initRouting();
  initToc();
  initZoom();
  initChecklist();
  initTabs();
  initFees();
  initCopy();
  checkPdf();
  lift();
})();
