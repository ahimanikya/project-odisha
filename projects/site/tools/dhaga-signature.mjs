// Signature presentation is derived from canonical records; offline sources remain untouched.
// Public wording preserves source limitations while keeping production history in canonical evidence.
export const publicDhagaText = value => String(value ?? '')
 .replaceAll('Meanings here are original editorial interpretations reviewed by a separate AI reviewer; human Odia proofreading remains pending.', 'Meanings here are editorial interpretations, not independently established traditional meanings. Odia wording remains subject to correction.')
 .replaceAll('Short saying independently located; explanation and variant review pending.', 'Short saying independently located; its explanation and relationship to other variants are not established.');
const esc = value => publicDhagaText(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const p = (value, lang='') => value ? `<p${lang ? ` lang="${lang}"` : ''}>${esc(value).replaceAll('\n','<br>')}</p>` : '';
export function dhagaSignatureManifest(data, authorBio, sourceCredit) {
 const sources = new Map(data.sources.map(s=>[s.id,s]));
 const credit = id => {const s=sources.get(id); if(!s) throw Error('Missing Dhaga source: '+id);return `<section class="source"><h3>${esc(s.title)}</h3>${sourceCredit(s)}${p(s.limits)}</section>`;};
 const intro = data.book_intro;
 const introSources=[...new Set(intro.sections.flatMap(s=>s.paragraphs.flatMap(p=>p.source_ids||[])))];
 const introHTML = intro.odia.map(t=>p(t,'or')).join('')+intro.english.map(t=>p(t,'en')).join('')+intro.sections.map(s=>`<section><h2 lang="or">${esc(s.title_odia)}</h2><h2>${esc(s.title_english)}</h2>${s.paragraphs.map(q=>p(q.odia,'or')+p(q.english,'en')).join('')}</section>`).join('')+'<section><h2>Introduction sources</h2>'+introSources.map(credit).join('')+'</section>';
 return {title:data.cover.title_english,titleOdia:data.cover.title_odia,author:data.cover.byline,cover:{src:'/dhaga/assets/signature-cover.webp',alt:data.cover.title_english+' — '+data.cover.title_odia+'; a tree grows from a travelling suitcase',hasTypography:true},spine:{src:"/dhaga/assets/signature-spine.webp",alt:"Words We Carry — book spine"},backCover:{src:"/dhaga/assets/signature-back.webp",alt:"Words We Carry — back cover"},introHTML,authorHTML:'<h3>'+esc(data.cover.byline)+'</h3>'+p(authorBio),entries:data.entries.map(e=>{
 const ids=[...new Set([...e.witnesses.map(w=>w.source_id),...e.variants.map(v=>v.source_id).filter(Boolean),...(e.context_source_ids||[])])];
 const notesHTML='<h2>Sources and reading notes</h2>'+p(e.narrative_credit)+'<h3>Recorded witnesses</h3>'+e.witnesses.map(w=>'<section>'+p(sources.get(w.source_id)?.title)+p(w.locator)+(w.wording?p(w.wording,'or'):'')+p(w.note)+p(w.source_label)+(w.source_explanation?'<h4>Source explanation</h4>'+p(w.source_explanation,'or'):'')+(w.supplied_gloss_odia?'<h4>Source gloss</h4>'+p(w.supplied_gloss_odia,'or'):'')+'</section>').join('')+(e.variants.length?'<h3>Recorded variants</h3>'+e.variants.map(v=>p(v.odia,'or')+p(v.transliteration,'or-Latn')+p(v.locator)+p(v.note)).join(''):'')+'<h3>Origin and limits</h3>'+p(e.origin_note)+p(e.limits)+p(e.normalization_note)+p(e.attribution_lead)+(e.editorial_lemma?'<h3>Editorial wording</h3>'+p(e.editorial_lemma.text,'or')+p(e.editorial_lemma.status):'')+(e.editorial_corrections?.length?'<h3>Corrections</h3>'+e.editorial_corrections.map(c=>p(c.date)+p(c.original+' → '+c.corrected,'or')+p(c.reason)).join(''):'')+'<h3>Rights</h3>'+p(e.rights_note)+ids.map(credit).join('');
 return {id:e.id,title:e.title,odia:e.odia,transliteration:e.transliteration,tags:e.tags,route:'/dhaga/sayings/'+e.id.toLowerCase()+'.html',notesHTML};
 })};
}
export function signatureAssets(manifest) {
 return '<link rel="preload" as="image" href="/dhaga/assets/signature-cover.webp"><link rel="prefetch" as="image" href="/dhaga/assets/signature-spine.webp"><link rel="prefetch" as="image" href="/dhaga/assets/signature-back.webp"><link rel="stylesheet" href="/dhaga/assets/signature-reader.css"><script id="dhaga-signature-manifest" type="application/json">'+JSON.stringify(manifest).replaceAll('<','\\u003c')+'</script><script type="module" src="/dhaga/assets/signature-reader.js"></script>';
}
