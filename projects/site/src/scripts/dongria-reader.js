// Dongria's reader enhances the complete, independently usable reading routes.
// It deliberately has no dependency on the other books' reader scripts or styles.
(() => {
  const manifest = document.getElementById('dongria-manifest');
  if (!manifest || !('HTMLDialogElement' in window)) return;
  const book = JSON.parse(manifest.textContent);
  const originalTitle = document.title;
  const dialog = document.createElement('dialog');
  dialog.id = 'dongria-reader';
  dialog.setAttribute('aria-describedby', 'dr-reading-help');
  dialog.setAttribute('aria-label', book.title + ' — page-turning reader');
  dialog.innerHTML = `<div class="dr-volume"><header class="dr-toolbar"><a href="#read-cover" class="dr-brand">Dongria Kondh</a><nav aria-label="Reader tools"><a href="#read-contents">Contents</a><button type="button" id="dr-scroll" aria-label="Switch to Scroll view" aria-controls="dr-pages" aria-describedby="dr-reading-help">Scroll view</button><button type="button" id="dr-close">Close</button></nav></header><p id="dr-reading-help" class="dr-reading-help">For continuous reading with a screen reader, choose Scroll view. Each section includes its full text and notes.</p><section id="dr-pages" class="dr-stage" aria-label="Book pages"></section><footer class="dr-footer"><button type="button" id="dr-prev">← Previous</button><span id="dr-count" role="status"></span><button type="button" id="dr-next">Next →</button></footer></div>`;
  document.body.append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const stage = $('.dr-stage');
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const ornament = '<img class="dr-mark" src="/assets/dongria-signature/printers-mark.svg" alt="" width="180" height="42">';
  const sections = [
    {key: 'cover', title: 'Front cover'}, {key: 'title', title: book.title},
    {key: 'contents', title: 'Contents'},
    ...book.frontmatter,
    ...book.chapters.map(chapter => ({...chapter, key: chapter.slug, chapter: true})),
    ...book.backmatter,
    {key: 'back', title: 'Back cover'}
  ];
  const keys = sections.map(section => section.key);
  const cache = new Map();
  let anchors = new Map(), passages = [], position = null, lastColumn = 0;
  let restoring = false, programmaticScrollTop = null, scrollTimer;
  const noteOrigins = new Map();
  let current = 0, page = 0, total = 1, pitch = 1, flow, sequence = 0, busy = false;
  let scrolling = false, animation, touch, previousOverflow, returnFocus;
  const single = () => matchMedia('(max-width: 800px)').matches;
  const entryHash = (index, passage) => '#read-' + keys[index] + (passage && typeof passage === 'object'
    ? '/at/' + encodeURIComponent(passage.anchor) + '/' + (passage.offset || 0)
    : passage ? '/' + passage : '');
  function readHash(hash = location.hash) {
    const match = hash.match(/^#read-([^/]+)(?:\/(?:at\/([^/]+)(?:\/(\d+))?|(\d+|end)))?$/);
    if (!match) return null;
    const index = keys.indexOf(match[1]);
    if (index < 0) return null;
    try { return {index, passage: match[2] ? {anchor:decodeURIComponent(match[2]), offset:Number(match[3]) || 0} : null, legacy:match[4]}; }
    catch { return null; }
  }
  const sectionHash = key => '#read-' + key;
  const contents = () => `<nav class="dr-contents" aria-label="Book contents"><h1>Contents</h1>${book.frontmatter.map(item => `<a href="${sectionHash(item.key)}">${esc(item.title)}</a>`).join('')}${book.parts.map(part => `<h2>${esc(part.title)}</h2>${book.chapters.filter(item => item.part === part.id).map(item => `<a href="${sectionHash(item.slug)}"><span>${String(item.number).padStart(2, '0')}</span>${esc(item.title)}</a>`).join('')}`).join('')}${book.backmatter.map(item => `<a href="${sectionHash(item.key)}">${esc(item.title)}</a>`).join('')}</nav>`;
  function prepare(element, promoteHeading = false) {
    const clone = element.cloneNode(true);
    if (promoteHeading) {
      for (const original of clone.querySelectorAll('h2,h3,h4,h5,h6')) {
        const heading = document.createElement('h' + (Number(original.tagName.slice(1)) - 1));
        for (const attr of original.attributes) heading.setAttribute(attr.name, attr.value);
        heading.innerHTML = original.innerHTML;
        original.replaceWith(heading);
      }
    }
    const ids = new Map();
    for (const node of clone.querySelectorAll('[id]')) {
      const old = node.id;
      node.dataset.drSourceId = old;
      node.id = 'dr-content-' + old;
      ids.set(old, node.id);
    }
    for (const node of clone.querySelectorAll('[aria-labelledby], [aria-describedby]')) {
      for (const attr of ['aria-labelledby', 'aria-describedby']) {
        if (node.hasAttribute(attr)) node.setAttribute(attr, node.getAttribute(attr).split(' ').map(id => ids.get(id) || id).join(' '));
      }
    }
    for (const anchor of clone.querySelectorAll('a[href^="#"]')) {
      const key = decodeURIComponent(anchor.getAttribute('href').slice(1));
      if (ids.has(key)) anchor.setAttribute('href', '#' + ids.get(key));
      else if (keys.includes(key)) anchor.setAttribute('href', sectionHash(key));
      else if (key === 'chapters') anchor.setAttribute('href', '#read-contents');
    }
    for (const img of clone.querySelectorAll('img')) img.loading = 'eager';
    return clone.innerHTML;
  }
  async function content(section) {
    if (cache.has(section.key)) return cache.get(section.key);
    let html;
    if (section.chapter) {
      const response = await fetch(section.route);
      if (!response.ok) throw new Error('Chapter unavailable');
      const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
      const article = parsed.querySelector('.article-content');
      if (!article || !article.querySelector('h1') || !article.querySelector('.footnotes')) throw new Error('Incomplete chapter');
      html = `<p class="dr-kicker">Chapter ${String(section.number).padStart(2, '0')}</p>` + prepare(article);
    } else {
      const source = document.getElementById(section.source || section.key);
      if (!source) throw new Error('Section unavailable');
      html = prepare(source, true);
    }
    cache.set(section.key, html);
    return html;
  }
  function cancelAnimation() { animation?.remove(); animation = null; }
  function turnAnimation(snapshot, direction) {
    cancelAnimation();
    if (!snapshot || !direction || scrolling || !stage.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const leaf = document.createElement('div');
    leaf.className = 'dr-turn-leaf';
    leaf.inert = true;
    leaf.setAttribute('aria-hidden', 'true');
    snapshot.removeAttribute('aria-label');
    snapshot.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    leaf.append(snapshot);
    stage.append(leaf);
    animation = leaf;
    leaf.style.transformOrigin = direction > 0 ? 'left center' : 'right center';
    const motion = leaf.animate([
      {transform: 'perspective(1800px) rotateY(0deg)', opacity: 1},
      {transform: `perspective(1800px) rotateY(${direction > 0 ? -24 : 24}deg)`, opacity: .8, offset: .4},
      {transform: `perspective(1800px) rotateY(${direction > 0 ? -94 : 94}deg)`, opacity: 0}
    ], {duration: 430, easing: 'cubic-bezier(.25,.1,.25,1)', fill: 'both'});
    motion.onfinish = () => { if (animation === leaf) cancelAnimation(); };
  }
  // Passage identities depend on text/semantic source IDs, never viewport geometry.
  // This small non-security fingerprint keeps shared links concise and deterministic.
  function passageKey(element) {
    if (element.dataset.drSourceId) return element.dataset.drSourceId;
    const value = element.tagName + ':' + (element.textContent.trim().replace(/\s+/g, ' ') || element.getAttribute('src') || element.getAttribute('aria-label') || 'image');
    let fingerprint = 2166136261;
    for (let i = 0; i < value.length; i++) fingerprint = Math.imul(fingerprint ^ value.charCodeAt(i), 16777619) >>> 0;
    const label = value.slice(value.indexOf(':') + 1).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
    return 'passage-' + (label || element.tagName.toLowerCase()) + '-' + fingerprint.toString(36);
  }
  function indexPassages() {
    anchors = new Map(); passages = [];
    if (!flow) return;
    for (const element of flow.querySelectorAll('[id]')) {
      anchors.set(element.id, element);
      if (element.dataset.drSourceId) anchors.set(element.dataset.drSourceId, element);
    }
    const occurrences = new Map();
    for (const element of flow.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,th,td,nav a,img,svg')) {
      if (element.closest('svg') && element.tagName.toLowerCase() !== 'svg') continue;
      const key = passageKey(element), count = (occurrences.get(key) || 0) + 1;
      occurrences.set(key, count);
      const anchor = count > 1 ? key + '-' + count : key;
      element.dataset.drPassage = anchor;
      anchors.set(anchor, element);
      passages.push({anchor, element});
    }
  }
  function textRuns(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const runs = []; let node, offset = 0;
    while ((node = walker.nextNode())) {
      if (node.parentElement.closest('script,style,svg,[aria-hidden="true"]')) continue;
      runs.push({node, start:offset}); offset += node.length;
    }
    return runs;
  }
  function characterRange(passage) {
    const element = anchors.get(passage?.anchor);
    if (!element) return null;
    const runs = textRuns(element);
    const length = runs.reduce((n, run) => n + run.node.length, 0);
    let offset = Math.max(0, Math.min(Number(passage.offset) || 0, Math.max(0, length - 1)));
    for (const run of runs) {
      if (offset >= run.start + run.node.length) continue;
      let local = Math.max(0, offset - run.start);
      while (local < run.node.length && /\s/.test(run.node.data[local])) local++;
      if (local === run.node.length) continue;
      const range = document.createRange();
      range.setStart(run.node, local); range.setEnd(run.node, Math.min(run.node.length, local + 1));
      if ([...range.getClientRects()].some(rect => rect.width && rect.height)) return range;
    }
    return null;
  }
  function positionFor(element) {
    const own = element.dataset.drSourceId || element.dataset.drPassage || (element.id && anchors.has(element.id) ? element.id : null);
    if (own) return {anchor:own, offset:0};
    const parent = element.closest('[data-dr-passage]');
    if (!parent) return null;
    const range = document.createRange(); range.selectNodeContents(parent); range.setEndBefore(element);
    return {anchor:parent.dataset.drPassage, offset:range.toString().length};
  }
  const isOnSheet = (rect, sheet) => rect.width > 0 && rect.height > 0 && rect.left >= sheet.left - 1 && rect.right <= sheet.right + 1 && rect.top >= sheet.top - 1 && rect.bottom <= sheet.bottom + 1;
  function captureVisible() {
    if (!flow) return null;
    const box = stage.querySelector('.dr-sheet').getBoundingClientRect();
    for (const passage of passages) {
      const {element, anchor} = passage;
      if (element.matches('img,svg')) {
        if (isOnSheet(element.getBoundingClientRect(), box)) return {anchor, offset:0};
        continue;
      }
      for (const run of textRuns(element)) {
        for (const match of run.node.data.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(run.node, match.index); range.setEnd(run.node, match.index + match[0].length);
          const rects = [...range.getClientRects()];
          if (!rects.some(rect => isOnSheet(rect, box))) continue;
          if (isOnSheet(rects[0], box)) return {anchor, offset:run.start + match.index};
          // A long URL/word can itself cross a column boundary.
          for (let i = match.index; i < match.index + match[0].length; i++) {
            range.setStart(run.node, i); range.setEnd(run.node, i + 1);
            if ([...range.getClientRects()].some(rect => isOnSheet(rect, box))) return {anchor, offset:run.start + i};
          }
        }
      }
    }
    return position || (passages[0] ? {anchor:passages[0].anchor, offset:0} : null);
  }
  function remember(passage = captureVisible()) {
    if (!passage) return;
    position = passage;
    history.replaceState(null, '', entryHash(current, passage));
  }
  function updateButtons() {
    $('#dr-prev').disabled = current === 0 && page === 0;
    $('#dr-next').disabled = current === sections.length - 1 && page >= total - 1;
  }
  function measure() {
    if (!flow || scrolling) return;
    const sheet = stage.querySelector('.dr-sheet'); sheet.scrollLeft = 0; sheet.scrollTop = 0;
    const style = getComputedStyle(flow);
    pitch = parseFloat(style.width) + parseFloat(style.columnGap);
    const origin = flow.getBoundingClientRect(), columns = single() ? 1 : 2;
    const columnPitch = pitch / columns;
    let furthest = 1;
    // Inspect every actual rendered text line, including rights and companion text
    // after the notes. A numbered note or an empty sentinel is not an end marker.
    const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT); let node;
    while ((node = walker.nextNode())) {
      if (!node.data.trim() || node.parentElement.closest('script,style,svg,[aria-hidden="true"]')) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width && rect.height) furthest = Math.max(furthest, rect.right - origin.left);
    }
    for (const element of flow.querySelectorAll('img,svg')) {
      for (const rect of element.getClientRects()) if (rect.width && rect.height) furthest = Math.max(furthest, rect.right - origin.left);
    }
    lastColumn = Math.max(0, Math.floor((furthest - 1) / columnPitch));
    total = Math.floor(lastColumn / columns) + 1;
  }
  function paginate(requested = page) {
    if (!flow) return;
    if (scrolling) {
      total = 1; page = 0; flow.style.transform = '';
      $('#dr-count').textContent = sections[current].title + ' · Scroll view';
      updateButtons(); return;
    }
    page = requested === 'end' ? total - 1 : Math.max(0, Math.min(total - 1, Number(requested) || 0));
    flow.style.transform = `translateX(${-page * pitch}px)`;
    const first = page * (single() ? 1 : 2) + 1;
    $('.dr-folio-left').textContent = first;
    $('.dr-folio-right').textContent = lastColumn >= first ? first + 1 : '';
    $('#dr-count').textContent = `${sections[current].chapter ? 'Ch. ' + sections[current].number + ' · ' : ''}${single() ? 'Page' : 'Spread'} ${page + 1} of ${total}`;
    updateButtons();
  }
  function revealPosition(passage, focus = false) {
    const target = anchors.get(passage?.anchor);
    if (!target) return false;
    const range = characterRange(passage);
    const rect = range && [...range.getClientRects()].find(item => item.width && item.height) || [...target.getClientRects()].find(item => item.width && item.height) || target.getBoundingClientRect();
    restoring = true;
    if (scrolling) {
      const sheet = stage.querySelector('.dr-sheet');
      sheet.scrollTop += rect.top - sheet.getBoundingClientRect().top;
      programmaticScrollTop = sheet.scrollTop;
      paginate();
    } else {
      const offset = rect.left - flow.getBoundingClientRect().left;
      paginate(Math.floor((offset + 1) / pitch));
    }
    remember(passage);
    if (focus) { target.tabIndex = -1; target.focus({preventScroll:true}); }
    restoring = false;
    return true;
  }
  function reflow() {
    // A resize/image callback can run after a URL change but before hashchange.
    // Only reflow the saved passage when no newer navigation is pending.
    if (!flow || busy || !position || location.hash !== entryHash(current, position)) return;
    cancelAnimation();
    const saved = position;
    measure();
    if (!saved || !revealPosition(saved)) { paginate(); remember(); }
  }
  function open() {
    if (dialog.open) return;
    returnFocus = document.activeElement;
    previousOverflow = document.documentElement.style.overflow;
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    $('#dr-close').focus({preventScroll: true});
  }
  function close() {
    ++sequence;
    cancelAnimation();
    if (dialog.open) dialog.close();
    document.documentElement.style.overflow = previousOverflow || '';
    document.title = originalTitle;
    returnFocus?.focus?.({preventScroll: true});
  }
  function navigate(index, number = 0) {
    if (index < 0 || index >= sections.length) return;
    location.hash = entryHash(index, number);
  }
  async function render() {
    const address = readHash();
    if (!address) { if (dialog.open) close(); return; }
    const next = address.index;
    if (dialog.open && flow && current === next && !busy) {
      cancelAnimation(); measure();
      const restoreFocus = flow.contains(document.activeElement);
      if (!address.passage || !revealPosition(address.passage, restoreFocus)) {
        paginate(address.legacy || 0); remember();
        if (restoreFocus) {
          const target = position && anchors.get(position.anchor);
          if (target) { restoring = true; target.tabIndex = -1; target.focus({preventScroll:true}); restoring = false; }
        }
      }
      return;
    }
    const ticket = ++sequence;
    open();
    const section = sections[next];
    const isCover = section.key === 'cover' || section.key === 'back';
    busy = true; stage.setAttribute('aria-busy', 'true');
    let html;
    try {
      if (isCover) {
        const face = section.key === 'cover' ? book.cover : book.backCover;
        html = `<a class="dr-cover" href="${section.key === 'cover' ? '#read-title' : '#read-cover'}"><span class="dr-book-object" style="aspect-ratio:${face.width}/${face.height}"><span class="dr-board"></span><span class="dr-paper"></span><span class="dr-spine" aria-hidden="true"><img src="${esc(book.spine.src)}" width="${book.spine.width}" height="${book.spine.height}" alt=""></span><img src="${esc(face.src)}" width="${face.width}" height="${face.height}" alt="${esc(face.alt)}"></span><span>${section.key === 'cover' ? 'Open the book →' : 'Return to the front cover'}</span></a>`;
      } else if (section.key === 'title') {
        html = `<div class="dr-title-page"><p class="dr-kicker">Project Odisha · An illustrated reading</p>${ornament}<h1>Dongria Kondh:<br>Life in Niyamgiri</h1><p class="dr-byline">By ${esc(book.author)}</p><p>${esc(book.intro)}</p><p><a href="#read-contents">Contents →</a></p></div>`;
      } else if (section.key === 'contents') html = contents();
      else html = await content(section);
    } catch {
      html = `<h1>We couldn’t open this section</h1><p>The complete reading remains available on its original page.</p><p><button type="button" id="dr-retry">Try again</button> · <a data-dr-fallback href="${esc(section.route || '#' + (section.source || section.key))}">Read the scrolling page</a></p>`;
    }
    if (ticket !== sequence) return;
    const snapshot = flow && !scrolling ? stage.querySelector('.dr-sheet')?.cloneNode(true) : null;
    const direction = next - current;
    const focusWasInContent = flow?.contains(document.activeElement);
    current = next; page = 0; total = 1; position = null; busy = false;
    document.title = section.title === book.title ? book.title : section.title + ' — ' + book.title;
    stage.removeAttribute('aria-busy');
    stage.classList.toggle('dr-open', !isCover);
    stage.classList.toggle('dr-scrolling', scrolling && !isCover);
    stage.innerHTML = isCover ? html : `<div class="dr-running" aria-hidden="true"><span>Dongria Kondh</span><span>${esc(section.title)}</span></div><div class="dr-sheet"><article class="dr-flow" lang="en">${html}</article></div><div class="dr-folios" aria-hidden="true"><span class="dr-folio-left"></span><span class="dr-folio-right"></span></div>`;
    flow = $('.dr-flow');
    $('#dr-scroll').disabled = isCover;
    $('#dr-scroll').setAttribute('aria-label', scrolling ? 'Switch to Page view' : 'Switch to Scroll view');
    $('#dr-scroll').textContent = scrolling ? 'Page view' : 'Scroll view';
    $('#dr-count').textContent = section.title;
    $('#dr-retry')?.addEventListener('click', () => { flow = null; render(); });
    if (flow) {
      indexPassages(); measure();
      if (!address.passage || !revealPosition(address.passage)) { paginate(address.legacy || 0); remember(); }
      for (const img of flow.querySelectorAll('img')) {
        img.addEventListener('load', () => { if (ticket === sequence) reflow(); }, {once:true});
      }
      document.fonts.ready.then(() => { if (ticket === sequence) reflow(); });
      stage.querySelector('.dr-sheet').addEventListener('scroll', () => {
        if (!scrolling || restoring) return;
        const sheet = stage.querySelector('.dr-sheet'), programmed = programmaticScrollTop;
        programmaticScrollTop = null;
        if (programmed !== null && Math.abs(sheet.scrollTop - programmed) < 1) return;
        clearTimeout(scrollTimer); scrollTimer = setTimeout(() => { if (ticket === sequence && scrolling) remember(); }, 100);
      }, {passive:true});
      turnAnimation(snapshot, direction);
      if (focusWasInContent) {
        const target = address.passage && anchors.get(address.passage.anchor) || flow.querySelector('h1,h2');
        if (target) { restoring = true; target.tabIndex = -1; target.focus({preventScroll:true}); restoring = false; }
      }
    }
    updateButtons();
  }
  function turn(direction) {
    if (!dialog.open || busy) return;
    if (!flow || scrolling || page + direction < 0 || page + direction >= total) {
      navigate(current + direction, direction < 0 && !scrolling ? 'end' : 0);
      return;
    }
    cancelAnimation();
    const snapshot = stage.querySelector('.dr-sheet').cloneNode(true);
    paginate(page + direction); remember(); turnAnimation(snapshot, direction);
  }
  function reveal(target) {
    const passage = positionFor(target);
    if (passage) revealPosition(passage);
  }
  function linkDestination(anchor) {
    let url;
    try { url = new URL(anchor.getAttribute('href'), location.href); } catch { return null; }
    if (url.origin !== location.origin || (url.search && url.search !== location.search) || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return null;
    const path = value => value.replace(/\/$/, '');
    const chapter = sections.findIndex(section => section.route && path(section.route) === path(url.pathname));
    if (chapter >= 0) {
      let target; try { target = decodeURIComponent(url.hash.slice(1)); } catch { return null; }
      return {index:chapter, passage:target ? {anchor:target, offset:0} : null};
    }
    if (path(url.pathname) !== path(location.pathname)) return null;
    const reader = readHash(url.hash); if (reader) return reader;
    let target; try { target = decodeURIComponent(url.hash.slice(1)); } catch { return null; }
    if (anchors.has(target)) return {index:current, passage:{anchor:target, offset:0}};
    if (target === 'chapters') target = 'contents';
    const index = keys.indexOf(target);
    return index >= 0 ? {index, passage:null} : null;
  }
  dialog.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.hasAttribute('data-dr-fallback')) return;
    const destination = linkDestination(anchor);
    if (destination) {
      event.preventDefault(); cancelAnimation();
      if (anchor.hasAttribute('data-footnote-ref') && destination.passage) {
        const origin = positionFor(anchor);
        if (origin) noteOrigins.set(keys[current] + ':' + destination.passage.anchor.replace(/^dr-content-/, ''), origin);
      }
      if (destination.index === current && flow && destination.passage && anchors.has(destination.passage.anchor)) {
        history.pushState(null, '', entryHash(current, destination.passage));
        revealPosition(destination.passage, true);
      } else navigate(destination.index, destination.passage || destination.legacy || 0);
      return;
    }
    // A missing fragment must never silently dismiss the reading context.
    const raw = anchor.getAttribute('href');
    if (raw.startsWith('#')) {
      event.preventDefault();
      const note = anchor.closest('li[data-dr-source-id]');
      const origin = note && noteOrigins.get(keys[current] + ':' + note.dataset.drSourceId);
      if (anchor.hasAttribute('data-footnote-backref') && origin && revealPosition(origin, true)) return;
      $('#dr-count').textContent = 'Linked passage unavailable; your place is kept.';
    }
  });
  dialog.addEventListener('focusin', event => {
    if (!restoring && flow?.contains(event.target)) { cancelAnimation(); reveal(event.target); }
  });
  $('#dr-prev').addEventListener('click', () => turn(-1));
  $('#dr-next').addEventListener('click', () => turn(1));
  $('#dr-close').addEventListener('click', () => { location.hash = 'contents'; });
  dialog.addEventListener('cancel', event => { event.preventDefault(); location.hash = 'contents'; });
  document.querySelector('[data-dongria-continuous]')?.addEventListener('click', event => {
    event.preventDefault(); scrolling = true; navigate(keys.indexOf('author-note'));
  });
  $('#dr-scroll').addEventListener('click', () => {
    const saved = position || captureVisible(); scrolling = !scrolling;
    stage.classList.toggle('dr-scrolling', scrolling);
    $('#dr-scroll').setAttribute('aria-label', scrolling ? 'Switch to Page view' : 'Switch to Scroll view');
    $('#dr-scroll').textContent = scrolling ? 'Page view' : 'Scroll view';
    measure(); if (!saved || !revealPosition(saved)) paginate();
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || scrolling || event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(event.key)) {
      event.preventDefault(); turn(['ArrowLeft', 'PageUp'].includes(event.key) ? -1 : 1);
    }
    if (event.key === 'Home') { event.preventDefault(); navigate(0); }
    if (event.key === 'End') { event.preventDefault(); navigate(sections.length - 1); }
  });
  stage.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 && !event.target.closest('a,button,input,textarea') ? {x:event.touches[0].clientX, y:event.touches[0].clientY} : null;
  }, {passive: true});
  stage.addEventListener('touchend', event => {
    if (!touch || event.touches.length || scrolling) return;
    const dx = touch.x - event.changedTouches[0].clientX;
    const dy = touch.y - event.changedTouches[0].clientY;
    touch = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(Math.sign(dx));
  }, {passive: true});
  stage.addEventListener('touchcancel', () => { touch = null; }, {passive: true});
  window.addEventListener('hashchange', render);
  window.addEventListener('resize', () => { if (dialog.open && flow) reflow(); });
  render();
})();
