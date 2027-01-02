// Keep the reviewed textile edition intact through legacy jacket substitution.
export function preserveKotpadSignature(pages) {
 const catalogue=pages.find(page=>page.path==='books/index.html');
 const landing=pages.find(page=>page.path==='stories/kotpad/book/index.html');
 const pattern=/<article\b[^>]*data-book="kotpad"[^>]*>[\s\S]*?<\/article>/;
 const card=catalogue?.html.match(pattern)?.[0];
 if(!card?.includes('data-kotpad-invitation')||!landing?.html.includes('kotpad-manifest'))return ()=>{};
 const original=landing.html;
 return retired=>{
  if(!pattern.test(catalogue.html))throw Error('Kotpad catalogue card missing after jacket publication');
  catalogue.html=catalogue.html.replace(pattern,()=>card);
  landing.html=original;
  for(let i=retired.length-1;i>=0;i--)if(['images/mirgan-kotpad/front-cover.png','images/mirgan-kotpad/back-cover.png'].includes(retired[i])||pages.some(page=>page.html.includes('/'+retired[i])))retired.splice(i,1);
 };
}
