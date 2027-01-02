/* Words We Carry: isolated progressive enhancement of the existing Dhaga routes. */
(() => {
  const manifest = document.getElementById('dhaga-signature-manifest');
  if (!manifest || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const book = JSON.parse(manifest.textContent);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const keys = ['book-cover', 'book-introduction', 'book-contents', ...book.entries.map(e => 'saying-' + e.id), 'book-author', 'book-back'];
  const cache = new Map();
  const originalTitle = document.title;
  const reader = document.createElement('dialog');
  reader.id = 'dhaga-reader';
  reader.setAttribute('aria-labelledby', 'dhaga-reader-title');
  reader.innerHTML = `<div class="dr-volume"><header class="dr-header"><h1 id="dhaga-reader-title">${escape(book.title)}</h1><nav aria-label="Book tools"><a href="#book-contents">Contents</a><button type="button" id="dr-mode" aria-pressed="false">Scroll view</button><button type="button" id="dr-close" autofocus>Close book</button></nav></header><section class="dr-paper" aria-label="Book pages"><div class="dr-running" aria-hidden="true"><span>${escape(book.titleOdia)}</span><span id="dr-running-title"></span></div><div class="dr-viewport"><article class="dr-flow" lang="en"></article></div><div class="dr-folio" aria-hidden="true"><span id="dr-left-folio"></span><span class="dr-mark">❞ · ❞</span><span id="dr-right-folio"></span></div></section><footer class="dr-footer"><button type="button" id="dr-prev">← Previous</button><div><p id="dr-status" role="status" aria-atomic="true"></p><div class="dr-reading-links"><a id="dr-plain" hidden>Original reader</a><button type="button" id="dr-notes" hidden>Source notes</button></div></div><button type="button" id="dr-next">Next →</button></footer></div>`;
  document.body.append(reader);
  const notes = document.createElement('dialog');
  notes.id = 'dhaga-reader-notes';
  notes.setAttribute('aria-labelledby', 'dr-notes-title');
  notes.innerHTML = '<button type="button" class="dr-return">Return to reading</button><h2 id="dr-notes-title">Source notes</h2><div class="dr-notes-content"></div><button type="button" class="dr-return">Return to reading</button>';
  document.body.append(notes);
  const $ = selector => reader.querySelector(selector);
  const viewport = $('.dr-viewport'), flow = $('.dr-flow'), paper = $('.dr-paper');
  const status = $('#dr-status'), previous = $('#dr-prev'), next = $('#dr-next');
  let index = -1, page = 0, total = 1, pitch = 1, sequence = 0, busy = false, scroll = false;
  let opener, beforeHash = '', previousOverflow = '', touch, resizeTimer, geometryFrame;
  let measuredWidth = 0, measuredHeight = 0;
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  let noteOpener;
  const narrow = () => window.matchMedia('(max-width: 800px)').matches;
  const isBookHash = hash => keys.includes(hash.replace(/^#/, '').split('/')[0]);
  const hash = (i, p = 0) => '#' + keys[i] + (p ? '/' + p : '');
  function go(i, p = 0) { if (i >= 0 && i < keys.length) location.hash = hash(i, p); }
  function close() {
    ++sequence;
    busy = false;
    if (notes.open) notes.close();
    if (reader.open) reader.close();
    document.documentElement.style.overflow = previousOverflow;
    document.title = originalTitle;
    if (isBookHash(location.hash)) history.replaceState(null, '', location.pathname + location.search + beforeHash);
    if (opener?.isConnected) opener.focus({preventScroll:true});
  }
  $('#dr-close').addEventListener('click', close);
  reader.addEventListener('cancel', event => { event.preventDefault(); close(); });
  for (const button of notes.querySelectorAll('.dr-return')) button.addEventListener('click', () => notes.close());
  notes.addEventListener('close', () => noteOpener?.focus({preventScroll:true}));
  function showNotes() {
    const entry = book.entries[index - 3];
    if (busy || !entry?.notesHTML) return;
    noteOpener = $('#dr-notes');
    notes.querySelector('#dr-notes-title').textContent = entry.id.replace('POD-', '') + ' · Source notes';
    notes.querySelector('.dr-notes-content').innerHTML = entry.notesHTML;
    notes.showModal();
  }
  $('#dr-notes').addEventListener('click', showNotes);
  function contents() {
    return `<div class="dr-contents"><p class="dr-kicker">${book.entries.length} sayings · Odia and English</p><h2>Words to return to</h2><div class="dr-contents-links"><a href="#book-introduction">Introduction</a><a href="#book-author">About the author</a><a href="#book-back">Back cover</a></div><label for="dr-search">Find a saying in Odia, Romanised Odia or English</label><input id="dr-search" type="search" autocomplete="off"><p id="dr-results" role="status">${book.entries.length} sayings</p><ol role="list">${book.entries.map((entry, i) => `<li data-search="${escape([entry.id,entry.title,entry.odia,entry.transliteration,...(entry.tags || [])].join(' ').normalize('NFC').toLocaleLowerCase())}"><a href="#saying-${escape(entry.id)}"><span class="dr-entry-number">${String(i + 1).padStart(3, '0')}</span><span><span lang="or">${escape(entry.odia)}</span><span class="dr-english">${escape(entry.title)}</span></span></a></li>`).join('')}</ol></div>`;
  }
  async function entryHTML(entry) {
    if (cache.has(entry.id)) return cache.get(entry.id);
    const response = await fetch(entry.route, {credentials:'same-origin'});
    if (!response.ok) throw new Error('Unable to open reading');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const article = doc.querySelector('article.entry');
    const sourceBody = article?.querySelector('.reading-body');
    if (!article || !sourceBody) throw new Error('Reading missing');
    const body = sourceBody.cloneNode(true);
    body.querySelectorAll('.permalink, script, style').forEach(node => node.remove());
    // Resolve against the original saying route, not the book index.
    for (const node of body.querySelectorAll('[src], [href]')) {
      for (const attribute of ['src', 'href']) {
        const value = node.getAttribute(attribute);
        if (value && !value.startsWith('#')) node.setAttribute(attribute, new URL(value, new URL(entry.route, location.href)).href);
      }
    }
    for (const detail of body.querySelectorAll('details')) detail.open = true;
    const html = `<p class="dr-kicker">${escape(entry.id.replace('POD-', '').replaceAll('-', ' '))}</p><h2 class="dr-saying" lang="or">${escape(entry.odia)}</h2><p class="dr-transliteration" lang="or-Latn">${escape(entry.transliteration || '')}</p><h3 class="dr-entry-title">${escape(entry.title)}</h3>${body.innerHTML}<div class="dr-tailpiece" aria-hidden="true">❞ · ❞</div>`;
    cache.set(entry.id, html);
    // Bound the in-memory cache; the canonical routes remain the source.
    if (cache.size > 16) cache.delete(cache.keys().next().value);
    return html;
  }
  function layout(wanted = page) {
    if (!reader.open || index < 0) return;
    const staticPage = paper.classList.contains('dr-cover-page') || paper.classList.contains('dr-contents-page');
    paper.classList.toggle('dr-scroll', scroll && !staticPage);
    flow.style.transform = '';
    viewport.scrollLeft = 0;
    if (staticPage || scroll) {
      page = 0; total = 1;
    } else {
      if (viewport.clientHeight < 220 || flow.scrollHeight > flow.clientHeight + 3) {
        scroll = true;
        $('#dr-mode').setAttribute('aria-pressed', 'true');
        $('#dr-mode').textContent = 'Scroll view';
        layout(0);
        return;
      }
      const gap = parseFloat(getComputedStyle(flow).columnGap) || 0;
      pitch = flow.clientWidth + gap;
      total = Math.max(1, Math.ceil((flow.scrollWidth + gap - 2) / pitch));
      page = wanted === 'end' ? total - 1 : Math.max(0, Math.min(total - 1, Number(wanted) || 0));
      flow.style.transform = `translateX(${-page * pitch}px)`;
    }
    const entry = book.entries[index - 3];
    const label = entry ? `Saying ${index - 2} of ${book.entries.length}` : ['Cover', 'Introduction', 'Contents'][index] || (index === keys.length - 1 ? 'Back cover' : 'About the author');
    status.textContent = label + (staticPage ? '' : scroll ? ' · Scroll view' : ` · ${narrow() ? 'Page' : 'Spread'} ${page + 1} of ${total}`);
    previous.disabled = index === 0 && page === 0;
    next.disabled = index === keys.length - 1 && page === total - 1;
    $('#dr-left-folio').textContent = staticPage || scroll ? '' : String(page * (narrow() ? 1 : 2) + 1);
    $('#dr-right-folio').textContent = staticPage || scroll || narrow() ? '' : String(page * 2 + 2);
  }
  function animate(direction) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !paper.animate) return;
    paper.animate([{opacity:.55, transform:`perspective(1600px) rotateY(${direction > 0 ? 2 : -2}deg)`},{opacity:1, transform:'none'}], {duration:220, easing:'ease-out'});
  }
  async function render() {
    const [key, wanted] = location.hash.slice(1).split('/');
    const target = keys.indexOf(key);
    if (target < 0) { if (reader.open) close(); return; }
    const token = ++sequence;
    const old = index;
    if (!reader.open) {
      opener = document.activeElement;
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      reader.showModal();
    }
    index = target;
    busy = true;
    paper.setAttribute('aria-busy', 'true');
    const entry = book.entries[index - 3];
    document.title = book.title + (entry ? ' — ' + entry.title : '') + ' | Project Odisha';
    let html = '';
    paper.className = 'dr-paper';
    viewport.scrollTop = 0;
    if (index === 0) {
      paper.classList.add('dr-cover-page');
      html = `<a class="dr-cover" href="#book-introduction"><span class="dr-jacket"><img src="${escape(book.cover.src)}" alt="${escape(book.cover.alt)}" width="1055" height="1491">${book.cover.hasTypography ? '' : `<span class="dr-jacket-type"><strong>${escape(book.title)}</strong><span lang="or">${escape(book.titleOdia)}</span><span class="dr-jacket-author">${escape(book.author)}</span></span>`}</span><span>Open the book →</span></a>`;
    } else if (index === 1) {
      html = `<p class="dr-kicker">By ${escape(book.author)}</p><h2>${escape(book.title)}</h2><h3 lang="or">${escape(book.titleOdia)}</h3>${book.introHTML || ''}<p><a href="#book-contents">Find a saying →</a></p>`;
    } else if (index === 2) {
      paper.classList.add('dr-contents-page'); html = contents();
    } else if (entry) {
      try { html = await entryHTML(entry); }
      catch { html = `<h2>This saying could not be opened</h2><p>Your place is saved. Please try again, or open its existing reader.</p><p><button type="button" id="dr-retry">Try again</button> · <a href="${escape(entry.route)}">Read this saying</a></p>`; }
    } else if (index === keys.length - 1) {
      paper.classList.add('dr-cover-page');
      html = `<div class="dr-back"><span class="dr-tailpiece" aria-hidden="true">❞ · ❞</span><p class="dr-kicker">Project Odisha</p><h2>${escape(book.title)}</h2><h3 lang="or">${escape(book.titleOdia)}</h3><p>${escape(book.backText || 'Odia sayings carry images, humour and ways of judging everyday life. Odia and English meanings, usage and illustrations.')}</p><p>${book.entries.length} sayings · By ${escape(book.author)}</p><a href="#book-cover">Return to the cover →</a></div>`;
    } else html = `<h2>About the author</h2>${book.authorHTML || `<p>${escape(book.author)}</p>`}<p><a href="#book-back">Back cover →</a></p>`;
    if (token !== sequence) return;
    flow.innerHTML = html;
    $('#dr-running-title').textContent = entry?.title || '';
    $('#dr-plain').hidden = !entry;
    if (entry) $('#dr-plain').href = entry.route;
    $('#dr-notes').hidden = !entry?.notesHTML;
    $('#dr-mode').hidden = index === 0 || index === 2 || index === keys.length - 1;
    const retry = $('#dr-retry'); if (retry) retry.addEventListener('click', render);
    const search = $('#dr-search');
    if (search) {
      let timer;
      search.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const query = search.value.normalize('NFC').trim().toLocaleLowerCase();
          let matches = 0;
          for (const item of flow.querySelectorAll('li[data-search]')) { item.hidden = !item.dataset.search.includes(query); if (!item.hidden) matches++; }
          $('#dr-results').textContent = matches ? `${matches} ${matches === 1 ? 'saying' : 'sayings'}` : 'No sayings match. Try another word.';
        }, 150);
      });
    }
    // Use final font metrics and decoded image sizes before measuring columns.
    for (const img of flow.querySelectorAll('img')) img.loading = 'eager';
    // Allow newly inserted Odia text to request its font faces before awaiting them.
    await nextFrame();
    if (token !== sequence) return;
    await Promise.all([document.fonts.ready, ...[...flow.querySelectorAll('img')].map(img => img.decode?.().catch(() => {}) || Promise.resolve())]);
    if (token !== sequence) return;
    // Status and tool wrapping can shrink the paper after its first measurement.
    // Keep the requested page (including /end) through both settling frames.
    const requestedPage = wanted || 0;
    layout(requestedPage);
    for (let pass = 0; pass < 2; pass++) {
      await nextFrame();
      if (token !== sequence) return;
      layout(requestedPage);
    }
    measuredWidth = viewport.clientWidth;
    measuredHeight = viewport.clientHeight;
    busy = false; paper.removeAttribute('aria-busy');
    animate(index - old);
    // Content focus is explicit; keyboard users can immediately read or tab onward.
    if (old !== index && old >= 0 && !wanted) { const heading = flow.querySelector('h2, .dr-cover, .dr-back'); if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); } }
  }
  function turn(direction) {
    if (busy || !reader.open || notes.open) return;
    if (!scroll && page + direction >= 0 && page + direction < total) {
      layout(page + direction); animate(direction);
      history.replaceState(null, '', hash(index, page));
    } else go(index + direction, direction < 0 && !scroll ? 'end' : 0);
  }
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  $('#dr-mode').addEventListener('click', () => {
    scroll = !scroll;
    $('#dr-mode').setAttribute('aria-pressed', String(scroll));
    $('#dr-mode').textContent = 'Scroll view';
    layout(0);
  });
  reader.addEventListener('keydown', event => {
    if (notes.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (['ArrowLeft','ArrowRight'].includes(event.key) || (!scroll && ['PageUp','PageDown'].includes(event.key))) {
      event.preventDefault(); turn(['ArrowLeft','PageUp'].includes(event.key) ? -1 : 1);
    }
  });
  viewport.addEventListener('touchstart', event => { touch = event.touches.length === 1 && !event.target.closest('a,button,input,select,textarea') ? {x:event.touches[0].clientX,y:event.touches[0].clientY} : null; }, {passive:true});
  viewport.addEventListener('touchend', event => {
    if (!touch || event.touches.length || scroll || index === 2 || !event.changedTouches.length) return;
    const dx = touch.x - event.changedTouches[0].clientX, dy = touch.y - event.changedTouches[0].clientY;
    touch = null;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.8) turn(Math.sign(dx));
  }, {passive:true});
  // A tabbed link in a later column must bring its page into view.
  flow.addEventListener('focusin', event => {
    if (scroll || total <= 1) return;
    const rect = event.target.getBoundingClientRect(), base = flow.getBoundingClientRect();
    layout(Math.floor(Math.max(0, rect.left - base.left + 1) / pitch));
  });
  for (const container of [reader, notes]) container.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || isBookHash(link.hash)) return;
    const target = [...container.querySelectorAll('[id]')].find(node => '#' + node.id === link.hash);
    if (!target) return;
    event.preventDefault();
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    if (container === notes || scroll) target.scrollIntoView({block:'nearest'});
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && isBookHash(link.hash) && !reader.open) { opener = link; beforeHash = isBookHash(location.hash) ? '' : location.hash; }
  });
  window.addEventListener('hashchange', render);
  function remeasure() {
    if (!reader.open || busy) return;
    cancelAnimationFrame(geometryFrame);
    geometryFrame = requestAnimationFrame(() => {
      if (!reader.open || busy) return;
      measuredWidth = viewport.clientWidth;
      measuredHeight = viewport.clientHeight;
      layout(page);
    });
  }
  // Observe the available page area, not the flowing text: pagination itself must
  // not trigger a resize loop. Toolbar/footer wrapping and zoom do change it.
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (Math.abs(viewport.clientWidth - measuredWidth) > .5 || Math.abs(viewport.clientHeight - measuredHeight) > .5) remeasure();
  }).observe(viewport);
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(remeasure, 120); });
  document.fonts.addEventListener('loadingdone', remeasure);
  render();
})();
