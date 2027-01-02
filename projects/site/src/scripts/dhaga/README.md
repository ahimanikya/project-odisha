# Words We Carry signature reader

This is an isolated progressive enhancement of `/dhaga/`. The public adapter creates its manifest from the current `projects/odia-dhaga/collection.json`; the original index, redirect reader, all saying routes, offline pages, artwork and historical editions are preserved.

The static browse and search remain available without JavaScript. Supported browsers open a native dialog with an intact existing letterpress jacket, bilingual introduction, searchable linked contents, responsive columns, scroll mode, source notes with return focus, author and back cover. `#saying-POD-DHAGA-NNN` links directly to a saying; an optional `/N` keeps its responsive page/spread offset. Page counts are local to each saying and viewport, not PDF folios.

The catalogue's private memory and printed-copy forms are scoped through `DhagaInvitation.astro` and the established heritage submission service. No test submissions are sent. No book PDF controls are added. New print proofs belong outside the repository and deployment tree; do not add their URLs to the site.

The reader jacket is copied from the existing `tools/lp-words-we-carry.webp`. It has a distinct exported filename to prevent publication's cover substitution from applying twice. Its explicit preload lets the coastal finalizer retain it. Fonts retain their existing licence files. All source strings are escaped before markup or JSON serialization.

Verification on 2 January 2027: full build and 943 site tests passed. Chromium desktop 1440×1000 and phone 390×844 checks covered keyboard and touch navigation, contents/search, first/last sayings, note dialog/return focus, scroll fallback, back cover, closing, private form visibility and absence of PDF links. JavaScript-disabled browse retained all 550 entries and static targets. Source review identified and resolved preservation of corrections, glosses, attribution qualifications, multiline headwords and publication asset retention. VoiceOver and physical print/binding checks were not performed.
