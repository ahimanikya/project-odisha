// Dongria's reader enhances the complete, independently usable reading routes.
// It deliberately has no dependency on the other books' reader scripts or styles.
(() => {
  const manifest = document.getElementById('dongria-manifest');
  if (!manifest || !('HTMLDialogElement' in window)) return;
  const book = JSON.parse(manifest.textContent);
  const originalTitle = document.title;
  const dialog = document.createElement('dialog');
  dialog.id = 'dongria-reader';
  dialog.setAttribute('aria-label', book.title + ' — page-turning reader');
  dialog.innerHTML = `<div class="dr-volume"><header class="dr-toolbar"><a href="#read-cover" class="dr-brand">Dongria Kondh</a><nav aria-label="Reader tools"><a href="#read-contents">Contents</a><button type="button" id="dr-scroll" aria-pressed="false">Scroll view</button><button type="button" id="dr-close">Close</button></nav></header><section class="dr-stage" aria-label="Book pages"></section><footer class="dr-footer"><button type="button" id="dr-prev">← Previous</button><span id="dr-count" role="status"></span><button type="button" id="dr-next">Next →</button></footer></div>`;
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
  let current = 0, page = 0, total = 1, pitch = 1, flow, sequence = 0, busy = false;
  let scrolling = false, animation, touch, previousOverflow, returnFocus;
  const single = () => matchMedia('(max-width: 800px)').matches;
  const entryHash = (index, number = 0) => '#read-' + keys[index] + (number ? '/' + number : '');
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
  function updateButtons() {
    $('#dr-prev').disabled = current === 0 && page === 0;
    $('#dr-next').disabled = current === sections.length - 1 && page >= total - 1;
  }
  function paginate(requested = page) {
    if (!flow) return;
    if (scrolling) {
      total = 1; page = 0; flow.style.transform = '';
      $('#dr-count').textContent = sections[current].title + ' · Scroll view';
      updateButtons(); return;
    }
    // Keep focus-driven browser scrolling from adding to the column translation.
    const sheet = stage.querySelector('.dr-sheet');
    sheet.scrollLeft = 0; sheet.scrollTop = 0;
    const style = getComputedStyle(flow);
    pitch = parseFloat(style.width) + parseFloat(style.columnGap);
    const sentinel = flow.querySelector('.dr-end');
    const end = sentinel.getBoundingClientRect();
    const origin = flow.getBoundingClientRect();
    total = Math.max(1, Math.floor((end.left - origin.left + 1) / pitch) + 1);
    page = requested === 'end' ? total - 1 : Math.max(0, Math.min(total - 1, Number(requested) || 0));
    flow.style.transform = `translateX(${-page * pitch}px)`;
    const first = page * (single() ? 1 : 2) + 1;
    $('.dr-folio-left').textContent = first;
    $('.dr-folio-right').textContent = end.left - origin.left >= page * pitch + pitch / 2 - 1 ? first + 1 : '';
    $('#dr-count').textContent = `${sections[current].chapter ? 'Ch. ' + sections[current].number + ' · ' : ''}${single() ? 'Page' : 'Spread'} ${page + 1} of ${total}`;
    updateButtons();
  }
  function reflow() {
    paginate(location.hash.split('/')[1] || page);
    // Images/fonts can move a focused reference to another column after focusin.
    // Keep that reference reachable rather than retaining only its old page number.
    if (flow?.contains(document.activeElement)) reveal(document.activeElement);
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
    const match = location.hash.match(/^#read-([^/]+)(?:\/(\d+|end))?$/);
    const next = match ? keys.indexOf(match[1]) : -1;
    if (next < 0) { if (dialog.open) close(); return; }
    const ticket = ++sequence;
    open();
    const section = sections[next];
    const isCover = section.key === 'cover' || section.key === 'back';
    busy = true;
    stage.setAttribute('aria-busy', 'true');
    let html;
    try {
      if (isCover) {
        const face = section.key === 'cover' ? book.cover : book.backCover;
        html = `<a class="dr-cover" href="${section.key === 'cover' ? '#read-title' : '#read-cover'}"><span class="dr-book-object"><span class="dr-board"></span><span class="dr-paper"></span><span class="dr-spine">Dongria Kondh · Ahimanikya Satapathy</span><img src="${esc(face.src)}" width="${face.width}" height="${face.height}" alt="${esc(face.alt)}"></span><span>${section.key === 'cover' ? 'Open the book →' : 'Return to the front cover'}</span></a>`;
      } else if (section.key === 'title') {
        html = `<div class="dr-title-page"><p class="dr-kicker">Project Odisha · An illustrated reading</p>${ornament}<h1>Dongria Kondh:<br>Life in Niyamgiri</h1><p class="dr-byline">By ${esc(book.author)}</p><p>${esc(book.intro)}</p><p><a href="#read-contents">Contents →</a></p></div>`;
      } else if (section.key === 'contents') html = contents();
      else html = await content(section);
    } catch {
      html = `<h1>We couldn’t open this section</h1><p>The complete reading remains available on its original page.</p><p><button type="button" id="dr-retry">Try again</button> · <a href="${esc(section.route || '#' + (section.source || section.key))}">Read the scrolling page</a></p>`;
    }
    if (ticket !== sequence) return;
    const snapshot = flow && !scrolling ? stage.querySelector('.dr-sheet')?.cloneNode(true) : null;
    const direction = next - current;
    const focusWasInContent = flow?.contains(document.activeElement);
    current = next; page = 0; total = 1; busy = false;
    document.title = section.title === book.title ? book.title : section.title + ' — ' + book.title;
    stage.removeAttribute('aria-busy');
    stage.classList.toggle('dr-open', !isCover);
    stage.classList.toggle('dr-scrolling', scrolling && !isCover);
    stage.innerHTML = isCover ? html : `<div class="dr-running" aria-hidden="true"><span>Dongria Kondh</span><span>${esc(section.title)}</span></div><div class="dr-sheet"><article class="dr-flow" lang="en">${html}<span class="dr-end" aria-hidden="true"></span></article></div><div class="dr-folios" aria-hidden="true"><span class="dr-folio-left"></span><span class="dr-folio-right"></span></div>`;
    flow = $('.dr-flow');
    $('#dr-scroll').disabled = isCover;
    $('#dr-scroll').setAttribute('aria-pressed', String(scrolling));
    $('#dr-scroll').textContent = scrolling ? 'Page view' : 'Scroll view';
    $('#dr-count').textContent = section.title;
    $('#dr-retry')?.addEventListener('click', render);
    if (flow) {
      for (const img of flow.querySelectorAll('img')) {
        img.addEventListener('load', () => { if (ticket === sequence) reflow(); }, {once: true});
      }
      paginate(match[2]);
      document.fonts.ready.then(() => { if (ticket === sequence) reflow(); });
      turnAnimation(snapshot, direction);
      if (focusWasInContent) {
        const heading = flow.querySelector('h1,h2');
        if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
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
    paginate(page + direction);
    history.replaceState(null, '', entryHash(current, page));
    turnAnimation(snapshot, direction);
  }
  function reveal(target) {
    if (scrolling) { target.scrollIntoView({block: 'nearest'}); return; }
    const offset = target.getBoundingClientRect().left - flow.getBoundingClientRect().left;
    paginate(Math.floor((offset + 1) / pitch));
    history.replaceState(null, '', entryHash(current, page));
  }
  dialog.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href.startsWith('#read-')) return;
    const target = flow && [...flow.querySelectorAll('[id]')].find(node => node.id === decodeURIComponent(href.slice(1)));
    if (target) {
      event.preventDefault(); cancelAnimation(); reveal(target);
      target.tabIndex = -1; target.focus({preventScroll: true});
    } else close();
  });
  dialog.addEventListener('focusin', event => {
    if (flow?.contains(event.target)) { cancelAnimation(); reveal(event.target); }
  });
  $('#dr-prev').addEventListener('click', () => turn(-1));
  $('#dr-next').addEventListener('click', () => turn(1));
  $('#dr-close').addEventListener('click', () => { location.hash = 'contents'; });
  dialog.addEventListener('cancel', event => { event.preventDefault(); location.hash = 'contents'; });
  $('#dr-scroll').addEventListener('click', () => {
    scrolling = !scrolling;
    render();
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
  window.addEventListener('resize', () => {
    if (!dialog.open || !flow) return;
    cancelAnimation();
    const ratio = page / Math.max(1, total - 1);
    paginate(); paginate(Math.round(ratio * (total - 1)));
    if (flow.contains(document.activeElement)) reveal(document.activeElement);
  });
  render();
})();
