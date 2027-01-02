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
  let acceptedHash = '';
  let noteOpener, noteReturn, currentAnchor = '', passages = [], passageMap = new Map(), positioning = false, scrollTimer;
  const narrow = () => window.matchMedia('(max-width: 800px)').matches;
  const isBookHash = hash => keys.includes(hash.replace(/^#/, '').split('/')[0]);
  const hash = (i, p = 0) => '#' + keys[i] + (p ? '/' + p : '');
  function go(i, p = 0) { if (i >= 0 && i < keys.length) location.hash = hash(i, p); }
  // A place is a word within a text-derived block, never a screen number.
  // Offsets refer to source text; they survive font, viewport and spread changes.
  function textKey(text) {
    let value = 2166136261;
    for (const character of text) value = Math.imul(value ^ character.codePointAt(0), 16777619);
    return (value >>> 0).toString(36);
  }
  function indexPassages() {
    passages = []; passageMap = new Map();
    const duplicates = new Map();
    for (const block of flow.querySelectorAll('h1,h2,h3,h4,p,li,figcaption,img,a')) {
      if (block.closest('[aria-hidden="true"]') || (block.matches('a') && block.closest('p,li,figcaption,h1,h2,h3,h4')) || (!block.matches('img,a') && block.querySelector('h1,h2,h3,h4,p,li,figcaption'))) continue;
      const text = block.matches('img') ? block.alt + new URL(block.src, location.href).pathname : block.textContent;
      if (!text.trim()) continue;
      const stem = block.tagName.toLowerCase() + '-' + textKey(text);
      const occurrence = (duplicates.get(stem) || 0) + 1; duplicates.set(stem, occurrence);
      const key = stem + (occurrence > 1 ? '-' + occurrence : '');
      block.dataset.drAnchor = key;
      const part = {key, block, words:[]};
      if (block.matches('img')) part.words.push({offset:0, element:block});
      else {
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        let node, offset = 0;
        while ((node = walker.nextNode())) {
          for (const match of node.textContent.matchAll(/\S+/gu)) part.words.push({offset:offset + match.index, node, start:match.index, end:match.index + match[0].length});
          offset += node.textContent.length;
        }
      }
      passages.push(part); passageMap.set(key, part);
    }
  }
  function wordRects(word) {
    if (word.element) return [word.element.getBoundingClientRect()];
    const range = document.createRange(); range.setStart(word.node, word.start); range.setEnd(word.node, word.end);
    return [...range.getClientRects()];
  }
  function locatePassage(anchor) {
    const match = /^at-(.+)~(\d+)$/.exec(anchor || '');
    const part = match && passageMap.get(match[1]);
    if (!part) return null;
    const offset = Number(match[2]);
    return {part, word:part.words.find(word => word.offset >= offset) || part.words.at(-1)};
  }
  function visiblePassage() {
    for (const animation of paper.getAnimations()) animation.cancel();
    const box = viewport.getBoundingClientRect();
    const intersects = rect => rect.width && rect.height && rect.right > box.left + 1 && rect.left < box.right - 1 && rect.bottom > box.top + 1 && rect.top < box.bottom - 1;
    for (const part of passages) {
      if (![...part.block.getClientRects()].some(intersects)) continue;
      for (const word of part.words) if (wordRects(word).some(intersects)) return 'at-' + part.key + '~' + word.offset;
    }
    return currentAnchor;
  }
  function savePassage(anchor = visiblePassage()) {
    if (location.hash !== acceptedHash || !anchor || paper.classList.contains('dr-cover-page') || paper.classList.contains('dr-contents-page')) return;
    currentAnchor = anchor;
    acceptedHash = hash(index, anchor);
    history.replaceState(null, '', acceptedHash);
  }
  function restorePassage(anchor) {
    for (const animation of paper.getAnimations()) animation.cancel();
    const place = locatePassage(anchor);
    if (!place?.word) return false;
    positioning = true;
    const rect = wordRects(place.word)[0];
    if (!rect) { positioning = false; return false; }
    if (scroll) viewport.scrollTop += rect.top - viewport.getBoundingClientRect().top;
    else layout(Math.floor(Math.max(0, rect.left - flow.getBoundingClientRect().left + 1) / pitch));
    currentAnchor = anchor;
    nextFrame().then(nextFrame).then(() => { positioning = false; });
    return true;
  }
  function close() {
    ++sequence;
    busy = false;
    if (notes.open) { noteReturn = ''; notes.close(); }
    if (reader.open) reader.close();
    document.documentElement.style.overflow = previousOverflow;
    document.title = originalTitle;
    if (isBookHash(location.hash)) history.replaceState(null, '', location.pathname + location.search + beforeHash);
    if (opener?.isConnected) opener.focus({preventScroll:true});
  }
  $('#dr-close').addEventListener('click', close);
  reader.addEventListener('cancel', event => { event.preventDefault(); close(); });
  for (const button of notes.querySelectorAll('.dr-return')) button.addEventListener('click', () => notes.close());
  notes.addEventListener('close', () => {
    if (noteReturn) { restorePassage(noteReturn); savePassage(noteReturn); }
    noteOpener?.focus({preventScroll:true});
  });
  function showNotes() {
    const entry = book.entries[index - 3];
    if (busy || location.hash !== acceptedHash || !entry?.notesHTML) return;
    noteOpener = $('#dr-notes');
    noteReturn = scroll ? visiblePassage() : currentAnchor || visiblePassage();
    savePassage(noteReturn);
    notes.querySelector('#dr-notes-title').textContent = entry.id.replace('POD-', '') + ' · Source notes';
    notes.querySelector('.dr-notes-content').innerHTML = entry.notesHTML;
    notes.showModal();
  }
  $('#dr-notes').addEventListener('click', showNotes);
  function bookColophon() {
    return '<section class="dr-colophon"><h3>Reading and credits</h3><p>Read and share with care. Explanations and diagrams are contemporary aids, not evidence of a Dhaga’s age.</p><p>Odia: Chapakala 20 by Nasim Ali. English: Baskerville and system serif fallbacks. Additional character fallbacks: Noto Serif Oriya and Source Serif 4. Typeface licences: <a href="/dhaga/assets/Chapakala20-OFL.txt">Chapakala</a> · <a href="/dhaga/assets/NotoSerifOriya-OFL.txt">Noto Serif Oriya</a> · <a href="/dhaga/assets/SourceSerif4-OFL.txt">Source Serif 4</a>.</p><p><a href="/stories/odia-dhaga/">The Poetry We Speak</a> · <a href="/stories/essential-odia-dhaga/">25 sayings to carry with you</a> · <a href="/books/">All books</a>.</p></section>';
  }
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
    // Keep source fragment aliases without duplicating IDs in the underlying
    // catalogue. Also retain relationships for any labelled content in a reading.
    const sourceIds = new Map();
    for (const element of body.querySelectorAll('[id]')) {
      const original = element.id, unique = 'dr-reading-' + entry.id + '-' + original;
      sourceIds.set(original, unique); element.dataset.drSourceId = original; element.id = unique;
    }
    for (const element of body.querySelectorAll('[for],[aria-labelledby],[aria-describedby],[headers]')) for (const attribute of ['for','aria-labelledby','aria-describedby','headers']) {
      const value = element.getAttribute(attribute);
      if (value) element.setAttribute(attribute, value.split(/\s+/).map(id => sourceIds.get(id) || id).join(' '));
    }
    // Resolve against the original saying route, not the book index.
    for (const node of body.querySelectorAll('[src], [href]')) {
      for (const attribute of ['src', 'href']) {
        const value = node.getAttribute(attribute);
        if (value && !value.startsWith('#')) node.setAttribute(attribute, new URL(value, new URL(entry.route, location.href)).href);
      }
    }
    for (const detail of body.querySelectorAll('details')) detail.open = true;
    const html = `<section id="dr-entry-${escape(entry.id)}" data-dr-source-id="${escape(entry.id)}" class="dr-original-entry"><p class="dr-kicker">${escape(entry.id.replace('POD-', '').replaceAll('-', ' '))}</p><h2 class="dr-saying" lang="or">${escape(entry.odia)}</h2><p class="dr-transliteration" lang="or-Latn">${escape(entry.transliteration || '')}</p><h3 class="dr-entry-title">${escape(entry.title)}</h3>${body.innerHTML}</section><section class="dr-inline-notes">${entry.notesHTML || ''}</section><section class="dr-colophon"><h3>Reading and credits</h3>${doc.querySelector('footer')?.innerHTML || ''}<p>Chapakala 2.0 by Nasim Ali. Typeface licences: <a href="/dhaga/assets/Chapakala20-OFL.txt">Chapakala</a> · <a href="/dhaga/assets/NotoSerifOriya-OFL.txt">Noto Serif Oriya</a> · <a href="/dhaga/assets/SourceSerif4-OFL.txt">Source Serif 4</a>.</p><p><a href="/stories/odia-dhaga/">The Poetry We Speak</a> · <a href="/stories/essential-odia-dhaga/">25 sayings to carry with you</a>.</p><p class="dr-ending"><a href="${escape(entry.route)}">Original reading and correction route</a></p></section>`;
    cache.set(entry.id, html);
    // Bound the in-memory cache; the canonical routes remain the source.
    if (cache.size > 16) cache.delete(cache.keys().next().value);
    return html;
  }
  function layout(wanted = page) {
    if (!reader.open || index < 0) return;
    for (const animation of paper.getAnimations()) animation.cancel();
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
      pitch = parseFloat(getComputedStyle(flow).width) + gap;
      // The final indexed item is the actual last word/image of the complete
      // reading, after source notes, rights, licences and companion links. A
      // decorative margin must not manufacture a blank final screen.
      const lastWord = passages.at(-1)?.words.at(-1);
      const lastRect = lastWord && wordRects(lastWord).at(-1);
      total = lastRect
        ? Math.max(1, 1 + Math.floor((lastRect.right - flow.getBoundingClientRect().left - 1) / pitch))
        : Math.max(1, Math.ceil((flow.scrollWidth + gap - 2) / pitch));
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
    const requestedHash = location.hash;
    acceptedHash = requestedHash;
    const token = ++sequence;
    clearTimeout(scrollTimer);
    const old = index;
    if (!reader.open) {
      opener = document.activeElement;
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      reader.showModal();
    }
    if (notes.open) { noteReturn = ''; notes.close(); }
    index = target;
    busy = true;
    paper.setAttribute('aria-busy', 'true');
    const entry = book.entries[index - 3];
    document.title = book.title + (entry ? ' — ' + entry.title : '') + ' | Project Odisha';
    let html = '', loadFailed = false;
    paper.className = 'dr-paper';
    viewport.scrollTop = 0;
    if (index === 0) {
      paper.classList.add('dr-cover-page');
      html = `<a class="dr-cover" href="#book-introduction"><span class="dr-jacket">${book.spine ? `<img class="dr-spine" src="${escape(book.spine.src)}" alt="${escape(book.spine.alt)}" width="154" height="1540">` : ''}<img src="${escape(book.cover.src)}" alt="${escape(book.cover.alt)}" width="864" height="1232">${book.cover.hasTypography ? '' : `<span class="dr-jacket-type"><strong>${escape(book.title)}</strong><span lang="or">${escape(book.titleOdia)}</span><span class="dr-jacket-author">${escape(book.author)}</span></span>`}</span><span>Open the book →</span></a>`;
    } else if (index === 1) {
      html = `<p class="dr-kicker">By ${escape(book.author)}</p><h2>${escape(book.title)}</h2><h3 lang="or">${escape(book.titleOdia)}</h3>${book.introHTML || ''}<p><a href="#book-contents">Find a saying →</a></p>`;
    } else if (index === 2) {
      paper.classList.add('dr-contents-page'); html = contents();
    } else if (entry) {
      try { html = await entryHTML(entry); }
      catch { loadFailed = true; html = `<h2>This saying could not be opened</h2><p>Your place is saved. Please try again, or open its existing reader.</p><p><button type="button" id="dr-retry">Try again</button> · <a href="${escape(entry.route)}">Read this saying</a></p>`; }
    } else if (index === keys.length - 1) {
      paper.classList.add('dr-cover-page');
      html = `<div class="dr-back">${book.backCover ? `<img class="dr-back-art" src="${escape(book.backCover.src)}" alt="${escape(book.backCover.alt)}" width="864" height="1232">` : ''}<span class="dr-tailpiece" aria-hidden="true">❞ · ❞</span><p class="dr-kicker">Project Odisha</p><h2>${escape(book.title)}</h2><h3 lang="or">${escape(book.titleOdia)}</h3><p>${escape(book.backText || 'Odia sayings carry images, humour and ways of judging everyday life. Odia and English meanings, usage and illustrations.')}</p><p>${book.entries.length} sayings · By ${escape(book.author)}</p>${bookColophon()}<a href="#book-cover">Return to the cover →</a></div>`;
    } else html = `<h2>About the author</h2>${book.authorHTML || `<p>${escape(book.author)}</p>`}${bookColophon()}<p><a href="#book-back">Back cover →</a></p>`;
    if (token !== sequence || location.hash !== requestedHash) return;
    flow.innerHTML = html;
    currentAnchor = '';
    if (loadFailed) { passages = []; passageMap = new Map(); }
    else indexPassages();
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
    if (token !== sequence || location.hash !== requestedHash) return;
    await Promise.all([document.fonts.ready, ...[...flow.querySelectorAll('img')].map(img => img.decode?.().catch(() => {}) || Promise.resolve())]);
    if (token !== sequence || location.hash !== requestedHash) return;
    // Status and tool wrapping can shrink the paper after its first measurement.
    // Keep the requested page (including /end) through both settling frames.
    const requestedAnchor = wanted?.startsWith('at-') ? wanted : '';
    const requestedPage = requestedAnchor ? 0 : wanted || 0;
    layout(requestedPage);
    if (requestedAnchor) restorePassage(requestedAnchor);
    for (let pass = 0; pass < 2; pass++) {
      await nextFrame();
      if (token !== sequence || location.hash !== requestedHash) return;
      layout(requestedPage);
      if (requestedAnchor) restorePassage(requestedAnchor);
    }
    measuredWidth = viewport.clientWidth;
    measuredHeight = viewport.clientHeight;
    busy = false; paper.removeAttribute('aria-busy');
    if (!loadFailed) savePassage(requestedAnchor && locatePassage(requestedAnchor) ? requestedAnchor : visiblePassage());
    animate(index - old);
    // Content focus is explicit; keyboard users can immediately read or tab onward.
    if (old !== index && old >= 0 && !wanted) { const heading = flow.querySelector('h2, .dr-cover, .dr-back'); if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); } }
  }
  function turn(direction) {
    if (busy || location.hash !== acceptedHash || !reader.open || notes.open) return;
    if (!scroll && page + direction >= 0 && page + direction < total) {
      layout(page + direction);
      savePassage(); animate(direction);
    } else go(index + direction, direction < 0 && !scroll ? 'end' : 0);
  }
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  $('#dr-mode').addEventListener('click', () => {
    if (busy || location.hash !== acceptedHash) return;
    const anchor = scroll ? visiblePassage() : currentAnchor || visiblePassage();
    scroll = !scroll;
    $('#dr-mode').setAttribute('aria-pressed', String(scroll));
    $('#dr-mode').textContent = 'Scroll view';
    layout(0);
    restorePassage(anchor);
    savePassage(anchor);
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
    if (busy || location.hash !== acceptedHash || scroll || total <= 1) return;
    const rect = event.target.getBoundingClientRect(), base = flow.getBoundingClientRect();
    layout(Math.floor(Math.max(0, rect.left - base.left + 1) / pitch));
    if (!busy && !positioning) savePassage();
  });
  for (const container of [reader, notes]) container.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    const entry = book.entries[index - 3];
    if (url.origin !== location.origin || !url.hash || ![location.pathname, entry?.route].includes(url.pathname) || isBookHash(url.hash)) return;
    const id = decodeURIComponent(url.hash.slice(1));
    const target = [...container.querySelectorAll('[id],[data-dr-source-id]'), ...flow.querySelectorAll('[id],[data-dr-source-id]')].find(node => node.id === id || node.dataset.drSourceId === id);
    event.preventDefault();
    if (!target) {
      status.textContent = 'This reference is available in the original reading.';
      if (!$('#dr-plain').hidden) $('#dr-plain').focus({preventScroll:true});
      return;
    }
    if (notes.contains(target)) { target.tabIndex = -1; target.focus(); return; }
    if (notes.open) { noteReturn = ''; notes.close(); }
    const block = target.closest('[data-dr-anchor]') || target.querySelector('[data-dr-anchor]');
    const anchor = block ? 'at-' + block.dataset.drAnchor + '~0' : currentAnchor;
    restorePassage(anchor); savePassage(anchor);
    target.tabIndex = -1; target.focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && isBookHash(link.hash) && !reader.open) { opener = link; beforeHash = isBookHash(location.hash) ? '' : location.hash; }
  });
  viewport.addEventListener('scroll', () => {
    if (!scroll || busy || positioning || notes.open) return;
    // Capture immediately; only the address-bar write is debounced. A note or
    // mode change immediately after a scroll must return to the new passage.
    currentAnchor = visiblePassage();
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { if (!busy && !positioning) savePassage(currentAnchor); }, 100);
  }, {passive:true});
  window.addEventListener('hashchange', render);
  function remeasure() {
    if (!reader.open || busy || location.hash !== acceptedHash) return;
    cancelAnimationFrame(geometryFrame);
    geometryFrame = requestAnimationFrame(() => {
      if (!reader.open || busy || location.hash !== acceptedHash) return;
      measuredWidth = viewport.clientWidth;
      measuredHeight = viewport.clientHeight;
      const anchor = currentAnchor || visiblePassage();
      layout(page);
      restorePassage(anchor);
      savePassage(anchor);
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
