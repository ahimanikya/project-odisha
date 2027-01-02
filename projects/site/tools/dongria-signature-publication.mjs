// Preserve this edition through the legacy catalogue-wide jacket substitution.
// The other five jackets and all existing chapter publications keep their behavior.
export function preserveDongriaSignature(pages) {
  const catalogue = pages.find(page => page.path === 'books/index.html');
  const landing = pages.find(page => page.path === 'stories/dongria/book/index.html');
  const pattern = /<article\b[^>]*data-book="dongria"[^>]*>[\s\S]*?<\/article>/;
  const card = catalogue?.html.match(pattern)?.[0];
  if (!card?.includes('data-dongria-invitation')) return () => {};
  const originalLanding = landing?.html.includes('dongria-manifest') ? landing.html : null;
  // The legacy binding pass recognizes lp- URLs. Normalize only this temporary
  // card; restore the approved source card after the pass emits its lp2 assets.
  catalogue.html = catalogue.html.replace(pattern, () => card.replaceAll('/assets/lp2-dongria-kondh', '/assets/lp-dongria-kondh'));
  return retired => {
    if (!pattern.test(catalogue.html)) throw Error('Dongria catalogue card missing after jacket publication');
    catalogue.html = catalogue.html.replace(pattern, () => card);
    if (originalLanding !== null) landing.html = originalLanding;
    // Keep all still-referenced resources, including historical photographic credits.
    for (let i = retired.length - 1; i >= 0; i--) {
      if (pages.some(page => page.html.includes('/' + retired[i]))) retired.splice(i, 1);
    }
  };
}
