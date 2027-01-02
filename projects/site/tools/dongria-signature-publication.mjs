// Preserve this edition through the legacy catalogue-wide jacket substitution.
// The other five jackets and all existing chapter publications keep their behavior.
export function preserveDongriaSignature(pages) {
  const catalogue = pages.find(page => page.path === 'books/index.html');
  const landing = pages.find(page => page.path === 'stories/dongria/book/index.html');
  const pattern = /<article\b[^>]*data-book="dongria"[^>]*>[\s\S]*?<\/article>/;
  const card = catalogue?.html.match(pattern)?.[0];
  if (!card?.includes('data-dongria-invitation') || !landing?.html.includes('dongria-manifest')) return () => {};
  const originalLanding = landing.html;
  return retired => {
    if (!pattern.test(catalogue.html)) throw Error('Dongria catalogue card missing after jacket publication');
    catalogue.html = catalogue.html.replace(pattern, () => card);
    landing.html = originalLanding;
    // The restored photographic cover/back remain referenced public resources.
    for (let i = retired.length - 1; i >= 0; i--) {
      if (pages.some(page => page.html.includes('/' + retired[i]))) retired.splice(i, 1);
    }
  };
}
