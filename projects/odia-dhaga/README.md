# Odia Dhaga · ଓଡ଼ିଆ ଢଗଢମାଳି

A source-led repository of Odia sayings: what the words picture, what people mean by them, and what the evidence actually establishes.

Open **[index.html](index.html)** in a browser. Search in Odia, Romanised Odia or English, filter by theme, read the original wording, explanations and illustrations. The reading collection works offline; detailed witnesses and source links remain in the canonical research records. The portable research data is **[collection.json](collection.json)**.

The current collection contains **550 explained sayings and idioms, 550 accompanying illustrations, and 271 source records**. It is a bounded collection, not a complete anthology. It includes user-supplied compilation witnesses alongside located public witnesses. Source wording, editorial repairs, uncertain readings and limits of interpretation remain identified; uploaded or separately copyrighted quotations retain their own rights. Historical comparison remains open. Odia explanations are editorial drafts, not a substitute for an experienced human language editor.

## Reading aloud

The web and offline HTML editions show each saying in Chapakala 20 Regular (Nasim Ali, v1.048, [SIL OFL 1.1](assets/Chapakala20-OFL.txt)), with Noto Serif Oriya as fallback. Each entry and recorded variant stores its own editable `transliteration` beside its source text. The Latin letters are a practical reading aid for Odia speakers. They simplify distinctions such as dental and retroflex sounds. Regional readings may differ. The guides have not had a full human pronunciation review.

Keep the same line breaks as the verse. Use aa for ଆ, chh for ଛ, j for ଯ, and n for nasalisation. For example, ମୁଁ reads as mun. In POD-DHAGA-353 the dictionary sense numbers remain in the source only. When correcting a reading, edit the corresponding entry JSON and run `python3 build.py` and `python3 -m unittest test_repository`. Run the print build separately for a new PDF release. The pronunciation edition has 380 pages. The pinned 359-page edition retains its original archive address.

## What we found

**An actual 1893 collection survives online.** The title page of [ଢଗମାଳିକା, ପ୍ରଥମଭାଗ](https://archive.org/details/dhagamalika-1893) identifies Gobinda Rath as publisher and Victoria Press, Cuttack,1893. Its 19-page scan is short enough for a complete future visual transcription. Entries are arranged under initial-letter headings. Printed page 2/PDF 3 contains a version of the lemon saying used in entry POD-DHAGA-001. That establishes an attestation by 1893; it does not identify the person who first said it. Old typography and poor OCR make unreviewed machine transcription unsuitable.

**The 1926 volume requires joint-credit care.** [ଓଡ଼ିଆ ଲୌକିକ ପଦ ବା ଢଗଢମାଳୀ ବଚନ,ଭାଗ୧](https://archive.org/details/dhagadhamali-bachana-v01-1926) has a 259-page scan. Both Gopal Chandra Praharaj and Pitambari Debi appear on the title page. Their respective roles and the relevant rights history need further investigation. A 1990 reprint is a distinct edition. This release has inspected opening pages, not read or transcribed the whole volume.

**A bibliography supplies a wider search map.** Raymond Doctor’s [2004 bibliography](https://naklada.ffos.hr/casopisi/index.php/proverbium/article/download/588/380/1682), Oriya section, printed 52–54, points to collections associated with Kapileshwar Vidyabhushana(1875), Bamana Dwibedi(1898), Apanna Panda(1923) and Mohan Chandra Das(1939). These are catalogue leads, not verified edition histories. The Panda date conflicts with a later account; retain the disagreement until title pages are compared.

**There is existing digital work to acknowledge.** [Prateek Pattanaik’s 2017 announcement](https://medium.com/prateek-pattanaik/crowdsourcing-odia-proverbs-dhagadhamali-1cac38c39dbc) describes a searchable, downloadable, contributable Airtable collection. Its current contents, size and reuse licence have not been verified here. This repository does not claim to be the first such effort or import that database without checking provenance.

**Openly licensed wording is available now.** The Wikimedia Incubator and Wiktionary pages linked in entries supply identifiable contemporary witnesses. Their open licence makes an attributed seed possible, but their community-edited status does not establish antiquity, village distribution or exclusive Odia origin. We preserve their wording, including spelling and punctuation, and clearly mark our added interpretation.

## What belongs in the collection?

“Dhaga” is a useful starting term, but the repository should distinguish rhymed maxims, proverbial sentences, idiomatic phrases, riddles and attributed verses. The [Wiktionary entry](https://or.wiktionary.org/w/index.php?title=ଢଗ_ଢମାଳି&oldid=72721) offers a distinction involving rhyme and satire; that is one dictionary’s account, not a rule that erases regional usage. The collection labels idiomatic sayings and other short expressions by genre and does not silently turn every short expression into the same genre.

The entries illustrate several ways sayings work: a useful act carried too far; a burden teaching skill; household advice contrasted with actual conduct; a crop’s lead time exposing late preparation; a small disagreement magnified into an epic conflict. Explaining the image is different from inventing an origin story. A wedding image does not prove a universal Odia wedding menu. A weather image does not become a meteorological law.

## Publicly available is not necessarily public domain

The source catalogue separates **access**, **reuse rights** and **evidential limits**:

- **Licensed contemporary text:** the selected Wikimedia material carries CC BY-SA 4.0. This permits reuse under conditions; it is not a public-domain declaration.
- **Historical scans:** the 1893 and 1926 files are accessible, but the inspected Internet Archive metadata did not provide a rights declaration. We link them and record limited findings rather than republishing their facsimiles. Author identity, joint credit, edition and jurisdiction need separate consideration before a public-domain certification.
- **Institutional reference:** the [DSAL Praharaj dictionary](https://dsal.uchicago.edu/dictionaries/praharaj/) links a CC BY-NC-ND 2.0 licence. Its digital edition is not treated as unrestricted data. Historical underlying text and the digital resource must not be casually conflated.
- **Other public access:** Odia Bibhaba’s indexed notice acknowledges that some books remain copyrighted. A modern anthology, blog, PDF or retailer listing is an access or discovery lead, not permission to copy it wholesale.

No scan has been bundled into this release. This is a research status report, not a blanket legal determination for every country.

## Entry method

Each entry retains the exact source wording, a literal English rendering, an Odia meaning, an extended explanation, a newly composed usage example, cultural context, source locators, origin limits and reuse attribution. Empty `variants` means no variant has been independently documented here, not that none exists. No invented transliteration or audio pronunciation has been added.

The source witness answers “where did we read this wording?” The explanation answers “how does this image convey its meaning?” Historical attestation, interpretation and regional usage must be assessed separately. Explanations and examples are editorial additions; they are not quotations from unnamed elders.

The lemon illustration is an original AI-generated, Pattachitra-inspired interpretation approved by the Founder. The eggplant diagram explains preparation and lead time. Neither is an archival image or a reconstruction of a particular ceremony. The earlier lemon diagram remains in the assets as a retained alternative. See artwork-provenance.json for the illustration record.

## Expansion work, in order

1. Transcribe the 19-page 1893 scan visually, keeping page/line locations and uncertain glyphs. Obtain a second human Odia proofreading pass before declaring a reliable diplomatic edition.
2. Investigate creator roles and rights for each historical edition; record the actual evidence rather than inferring public-domain status from an old publication date alone.
3. Read the 1926 preface and collection systematically. Link matching sayings by identity while preserving edition-specific forms. Do not merge duplicates solely because an English translation sounds similar.
4. Inspect the Abdul Aziz 1927, Jagannath Singh and 1949 catalogue leads in the source panel. Verify title pages, edition statements and rights before extraction.
5. Investigate the existing 2017 database’s present accessibility and licence; acknowledge its contributors and avoid duplicate transcription work where lawful reuse is possible.
6. Add region and dialect evidence from named publications or consented field records. Sambalpuri/Kosali and other regional forms need their own witnessed wording, not silent standard-Odia rewriting.
7. Record difficult historical material, including caste, gender or disability stereotypes, with context and careful access design. A prejudicial proverb is evidence of an expression, never evidence that its target group has the alleged trait.
8. Add pronunciation only from verified, licensed recordings or clearly labelled new readings. Add images only when they explain a specific metaphor.

No outreach or interviews have been conducted. Village, district, speaker, recording date and permission fields should remain absent or explicitly unknown until evidence exists.

## Attribution and reuse

Wikimedia-derived adapted entries and original Project Odisha explanations, examples, diagrams and illustrations are offered under **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**. Credit the linked **Wikimedia Incubator or Odia Wiktionary contributors**, preserve each revision link, and credit **Project Odisha** for editorial additions. Changes include selection, literal renderings, bilingual explanations, usage examples, structure and illustrations. Adaptations of licensed material must observe share-alike conditions. **The three brief SCERT quotations in048–050 are separate source material, not openly licensed or relicensed here**; their newly written commentary has the Project Odisha licence. Linked books, scans, websites and third-party fonts retain their own rights.

Examples of original wording sources (the canonical source registry retains all cited witnesses):

- [ବିବିଧ ଢଗଢମାଳି, revision 6945232](https://incubator.wikimedia.org/w/index.php?title=Wq/or/ବିବିଧ_ଢଗଢମାଳି&oldid=6945232): entries 001–008 and 011–015.
- [ଢଗଢମାଳି/ଲକ୍ଷଣାର୍ଥ, revision 4144125](https://incubator.wikimedia.org/w/index.php?title=Wq/or/ଢଗଢମାଳି/ଲକ୍ଷଣାର୍ଥ&oldid=4144125): entries 009–010, with newly written explanations.

Local font licences are preserved in `assets/`. Source records contain additional rights notes. The collection is Founder-directed. AI research, implementation and separate AI review are recorded in the project handoff; none is represented as human scholarship or community verification.

## Build and check

```sh
python3 projects/odia-dhaga/build.py
python3 projects/odia-dhaga/test_repository.py
python3 projects/odia-dhaga/test_transcription.py
```

The canonical data is `collection.json`; regenerate `index.html` after edits. Review textual changes against witnesses, not just automated tests. See [the source audit](../../kb/research/folklore/odia-dhaga-source-audit-2026-10-23.json) and [team handoff](../../kb/records/odia-dhaga-team-2026-10-23.json) for inspection and review limits.

## Coverage checkpoint

[coverage-ledger.json](coverage-ledger.json) records source-by-source progress and the exact next transcription page. At the historical 198-entry checkpoint, explained entries were counted separately from historical variants and repeated witnesses. The 1893 scan now has page-wide provisional transcription drafts for PDF pages 2–6 (printed pages 1–5): 83 tentative punctuation/layout segments across 80 physical body lines. These are research attempts, not 83 verified or newly explained sayings. Unclear glyphs and semantic boundaries remain explicit; no page is claimed fully transcribed or human-proofread. Targeted visual inspection reached terminal PDF19, an uncaptioned rider/horse illustration. The targeted cursor is null because the scan ended; the full-transcription cursor remains PDF2. The1926 volume has canonical frontmatter inventory for PDF1–12; the next canonical inventory page is PDF13. A broader local pass throughPDF60 remains separate research evidence until integrated. The bull-saying comparison on PDF6 points to existing entry002 and does not add a unique saying.

Drafts, exact source hashes, separate AI reviews and mechanical checks are linked in the coverage ledger. Multiple sayings can share one printed line, so their anchors preserve both line number and position within that line. Research drafts are kept outside `collection.json` and the reader browser until wording and interpretation are sufficiently supported.

## 127-position source concordance

Open [the research concordance](source127.html) directly for internal research. Its numbered records track the 2020 Pratikruti Samantray collection as discovery leads; they are not a republication of that compilation and do not represent127 completed explanations. Each independently located wording credits its witness and preserves variants; three brief SCERT quotations retain separate rights and are not openly licensed. Existing reader matches link back to the explained collection. Pending records remain visibly pending; duplicate positions do not increase the saying count.

Regenerate with `python3 projects/odia-dhaga/build_source_inventory.py`; check its completeness, references and escaping with `python3 projects/odia-dhaga/test_source_inventory.py`. Canonical research data lives in `source127.json`. Count independently witnessed positions separately from accepted reader entries. The next task is independent sourcing of the remaining positions, followed by explanation review; the numbered checklist itself earns no corpus or programme credit.


## Integrated reader and continuing research

The reviewed local reader through POD-DHAGA-089 is integrated here, preserving its wording, explanations, captions and source attributions. Separate AI review is recorded in [evidence](evidence/HANDOFF.json); the retained handoff is a historical delivery snapshot, so its pending-integration language describes its earlier state. Human proofreading remains pending.

The [127-position concordance](source127.html) has51 reader-linked positions,75 pending positions and1 duplicate. Added reader entries do not imply additional concordance matches. Eight pending positions have SCERT locator leads, not accepted transcriptions. Three short SCERT quotations in entries048–050 have separate source rights: they are not openly licensed or relicensed by this repository. Original commentary remains CC BY-SA4.0; source-specific rights are retained.

Historical1893 targeted inspection has reached the terminal PDF19; full transcription remains at PDF2. Provisional scan readings do not add explained entries. [The coverage ledger](coverage-ledger.json) and [latest dictionary cursor](evidence/dhaga-bulk-127-audit.json) retain the next research steps. The three new heritage illustrations are original contemporary interpretations; generation provenance and separate AI visual review are retained in [artwork-provenance.json](artwork-provenance.json). No source facsimile or checkpoint screenshots are bundled.

The early witness notes in048–050 retain the research-stage review-pending wording. Their final editorial status and later separate AI review supersede that stage; human proofreading remains pending. Original research evidence is preserved without retrospective alteration.

Entries092–108 add17 independently AI-reviewed records beyond the canonical91: two preserved local additions and15 newly verified pending-position expressions. At that release, all127positions had an explicit evidence disposition and86remained unresolved. The larger source pass has no two-entry cap. Human proofreading remains pending. See evidence/dhaga-bulk-review.json and evidence/dhaga-bulk-127-audit.json.


## Book source files and building

Edit one saying in `entries/POD-DHAGA-NNN.json`. These550 individual files are the narrative source, including each bilingual summary and optional illustration. Edit `collection-metadata.json` for sources, collection rights and the bilingual book introduction. `research-design.json` supplies the complete thematic chapter map. The original bilingual-summary research file is provenance only; the build reads the summaries from each entry.

Run `python3 build.py` in this folder. It reads the entry folder by default and regenerates `collection.json` (derived compatibility/export data; do not edit), `index.html` (bilingual contents article), `reader.html` (stable hash entry point) and `sayings/POD-DHAGA-NNN.html` (one complete saying per static page). All reading pages and previous/next navigation work without JavaScript; index search needs JavaScript. Print the contents article for every bilingual short reading, or an individual page for its full reading and explanations. Run `python3 -m unittest test_repository test_source_inventory` to check the source folder, generated pages, navigation, source-record integrity and offline assets. No source facsimiles are bundled.

## Printable reading edition

The reader download is `odia-dhaga-book.pdf`, an A4 book with flowing two-column readings and alternating illustration placement, a bilingual subject introduction, chapter contents and illustrations. The current550-entry edition includes all36 recorded variant wordings as reading cards, retaining their available explanations and meaningful uncertainty. Variant source locators and research-administration notes remain in the canonical records. All550 readings have an accompanying illustration; the original301 artwork files remain unchanged. The print edition has no textual-notes appendix; witness wording, source notes, repair notices and origin limits remain in the canonical records. Reader-facing introduction references and Sources & rights panels are omitted; canonical evidence and internal licence files remain unchanged.

After editing entries or the introduction, run `python3 build.py`, then regenerate the PDF with `python3 build_print.py` in an environment containing `requirements-print.txt`. The generator converts the bundled licensed fonts temporarily and uses HarfBuzz shaping for Odia. Inspect rendered pages after regeneration; PDF text extraction alone cannot verify Odia glyph shaping.

## Two illustrated additions · 25 October 2026

Entries109–110 add a distant-mountain/friend proverb and a contextual idiom for harsh treatment. The original127 concordance links position6 as an expanded orthographic variant and121 through an inflected dictionary example, with the editorial infinitive kept distinct. At that earlier delivery, all86 previously pending positions were assessed and84 remained unresolved. That edition contained110 illustrated entries across60 pages. Prior108 entries and artwork are preserved. See `evidence/all86-2026-10-25/` and `evidence/two-additions-2026-10-25/` for source, implementation and separate AI review evidence; no human proofreading is claimed.


## Consolidated expansion · 25 October 2026

Entries111–159 add49 separately AI-reviewed sayings and idioms in one batch: seven from dictionary witnesses and42 from additional inspected Incubator collections. Each has exact revision attribution, an original bilingual explanation, an original usage example and its own line illustration. Previous110 entries and illustrations are preserved, together with the three decorative PDF motifs. Similar themes are not automatically duplicate sayings; alternate wording is retained without inflating the count.

Nine more positions in the original127 concordance now link to completed explanations, with partial and expanded forms distinguished:51 linked,75 unresolved and one duplicate. Two additional discovered associations remain leads because no complete entry was accepted for them. The broad source pass does not establish exhaustive coverage of Odia oral tradition.

The crisis-vow saying retains one untranslated noun, and the opening of the devotional rhyme remains explicitly uncertain; their bounded interpretations follow the available context rather than silently repairing the wording. No historical facsimiles, unsupported district origins or human proofreading claims have been added. Source, editorial and visual reviews are retained in `evidence/expansion-2026-10-25/`.


## Cultural reading edition · 26 October 2026

The 26 October edition uses a new portrait cover and a bilingual introduction about language, everyday judgement and living away from Odisha. The first-person opening follows the Founder’s account of 35 years outside Odisha. All 159 Odia explanations have been expanded and separately AI reviewed. The revised book contains 90 pages; publication status belongs to the dated delivery record.

Superseded image working copies are removed from `assets/`. [The archive map](archived-artwork.json) preserves their exact SHA256 hashes, Git blobs and immutable links to commit21a471da. Historical evidence paths describe those earlier editions and resolve through this map; they are not missing current illustrations. Active entry art, decorative motifs and font licences remain local. No source scan or historical evidence record is removed.

## 30 October 2026: six reviewed additions

The 179-entry edition adds six separately reviewed sayings and idioms, each with a new line illustration and pinned digital witnesses. Entry036 gains a separately worded aunt-and-buffalo parallel without another count. Earlier173 entry bodies and artwork remain unchanged. The original127 concordance still has75 unresolved positions; historical research cursors are unchanged. Exact PDF pagination and publication status are recorded in the dated delivery evidence.

## 30 October 2026: batch04 edition

Six reviewed additions bring the reader to185 illustrated sayings, idioms and collection-attested verse. All prior179 entry bodies and artwork are preserved. Two new digital source records join reused witnesses. Historical cursors and75 unresolved original-concordance positions remain unchanged; publication status belongs to the dated delivery record.

### 30 October 2026 · 198-entry preparation

Thirteen reviewed additions bring this illustrated reader to198 entries and91 source records. Existing185 narratives and artwork remain unchanged;103 and156 gain separately sourced parallel wording. The195 salt-refusal parallel remains within that entry. The generated book has111 pages. Historical cursors and75 unresolved original-concordance positions remain unchanged. This local build awaits integrated review and the separate publication receipt.

## 30 October 2026 · 201-entry preparation

Three separately reviewed additions bring the illustrated reader to201 entries and94 source records. Entry187 gains a separately worded thematic parallel without another count. The prior198 narratives and artwork remain unchanged. The gruel saying preserves its printed flies wording alongside the discrepant digital fish transcription; the three-birth saying documents and questions the source belief rather than asserting a cause of poverty. Readings199 and200 use explicit full-width pages to retain all bilingual prose at the existing type size; other readings retain the flowing two-column layout. The generated book has114 pages. Historical cursors and75 unresolved concordance positions remain unchanged. Integrated visual review and publication are separate gates.

## 30 October 2026 · Local 202-entry trial

One separately reviewed candidate adds a contextual literary citation without treating it as a proverb witness. The local illustrated trial contains202 readings,97 source records and115 PDF pages. Reading202 uses the existing full-width treatment to preserve all prose and illustration at the established type size. The preceding201 narratives and art remain unchanged; historical cursors and75 unresolved concordance positions are preserved. This staged edition is not a publication or acceptance receipt.

## 30 October 2026 · Local 211-entry trial

Nine separately reviewed dictionary analogies join the reviewed202 local edition. The illustrated trial contains211 readings,99 source records and122 PDF pages. The digital213323 source is registered once; printed4856 is verification from the same dictionary lineage, not independent oral evidence. Readings204 and206 use measured full-width exceptions to preserve prose, existing type size and artwork. All prior202 narrative and artwork files remain unchanged. The75 unresolved concordance positions and historical cursors remain unchanged. This local trial is not an acceptance or publication receipt.

## 31 October 2026 · Local 214-entry trial

Three separately reviewed sayings join the211 edition, retaining all prior entry text and art. Four source records include digital67652 and printed2941 as the same dictionary lineage; the digital reading remains visible beside the print-based correction. All75 unresolved concordance positions and historical cursors remain unchanged. This local trial is not a publication receipt.

## 31 October 2026 · 219-reading local edition

Five reviewed dictionary-based sayings join the preceding214 readings, each with an original monochrome illustration. The hot-rice definition is cited as lexical context only, not another witness to the full saying. Historical transcription cursors and the75 unresolved original-list positions are unchanged. This staged edition awaits separate final review and publication.

## 31 October 2026 · 222-reading local edition

Three reviewed dictionary-based sayings join the preceding219 readings, each with an original monochrome illustration. The thorny-plant definition is lexical context only; the related ornament-and-twig variant retains its unresolved digital word. Historical transcription cursors and the75 unresolved original-list positions are unchanged. This staged edition awaits separate final review and publication.

## 1 November 2026 · 227-reading local edition

Five reviewed dictionary-based readings and original monochrome illustrations extend the222-reading edition. The thematic comparison appended to176 adds no reading. Two lexical notes remain context-only; the75 unresolved original-list positions and historical transcription cursors are unchanged. This isolated local edition awaits final review and publication.

## 1 November 2026 · 244-reading local edition

Seventeen reviewed dictionary-based readings and original monochrome illustrations extend the227-reading edition. The source169883 is lexical context for228 and a primary witness for241. The research-only073 parallel adds no entry or variant. All earlier reading text and artwork remain intact. Historical transcription cursors and75 unresolved original-list positions are unchanged. Binary PDF streams remove redundant ASCII85 encoding without changing image quality, typography or page geometry; final paired-output verification is recorded separately.

## 1 November 2026 · 245-reading local edition

One reviewed effort-and-gem saying and original illustration extend the244-reading edition. A hunger/bowl related-image parallel is attached to009 without replacing its medicine-frustration narrative;74876 is lexical context only. Historical cursors and75 unresolved positions remain unchanged. Binary PDF streams and existing typography are retained.


### 2 November 2026 staged 249-reading edition

Four reviewed sayings and their original illustrations extend the245-reading edition to249 readings. Earlier entry prose and artwork remain unchanged. The taṇḍa source for248 is lexical context only, not another witness to the saying. Historical source cursors and75 unresolved concordance positions remain unchanged.


### 3 November 2026 staged251-reading edition

Two reviewed sayings and their original illustrations extend the249-reading edition to251 readings. Earlier entry prose and artwork remain unchanged. Sources212713 and227729 provide lexical context only, not additional saying attestations. Critical counterreadings are editorial; historical source cursors and75 pending positions remain unchanged.


### 3 November 2026 staged254-reading edition

Three reviewed sayings and original illustrations extend the251-reading edition to254 readings. Earlier entry prose and artwork remain unchanged. Interpretations and imagined examples remain editorial, not established traditional morals or historical incidents. Historical source cursors and75 pending positions remain unchanged.


### 3 November 2026 staged299-reading edition

Forty-five reviewed readings and approved original illustrations extend the254-reading edition to299 readings. Earlier prose/art and historical source cursors/pending75 positions remain unchanged. Critical readings and imagined examples are editorial, not established traditional morals.


### 4 November 2026 staged301-reading edition

Two reviewed readings and approved original illustrations extend the299-reading edition to301 readings. Earlier prose/art and historical cursors/pending75 remain unchanged. Critical readings and imagined examples are editorial, not established traditional morals.


## Historical 2026-11-07 expanded candidate

The reviewed text package adds 57 readings to the preserved 301-entry book. The generated candidate contains 358 readings, 301 illustrations and 258 source records across 226 PDF pages. The 57 new readings have no new illustration; optional scene briefs are retained as proposals. Existing source qualifications, provisional readings and research backlogs remain in force. This local candidate awaits separate production review and public release; these counts do not claim publication or human proofreading.


## 2026-11-18 fully illustrated candidate

The550-reading candidate now contains550 illustrations:249 reviewed additions accompany readings302–550 while the original301 artwork files and every non-graphic entry field remain unchanged. All36 recorded variants and textual witness notes remain included. New print-image derivatives use the separately reviewed quality80 encoding at unchanged dimensions; the earlier301 retain their original quality90 encoding. Measured long readings use the existing full-width layout at normal type size. Prompts, exact asset hashes, separate visual reviews and retained correction histories are recorded in `evidence/illustrations550-2026-11-17/` and both artwork provenance manifests. This candidate awaits final production review and release; the public PDF descriptor continues to identify the preceding published edition until the coordinator binds the new release.


## 2026-11-18 reader presentation cleanup

The introduction now reads without reference markers or its notes bibliography. Sources & rights panels, their public navigation/page and the PDF Sources & Credits bibliography are omitted. At that stage textual notes and variant notes remained visible on the website; the subsequent cleanups below omit research notes from both reading formats while preserving variant explanations. All36 variant wordings and the550 canonical entries, source registry, artwork and internal provenance/licence files remain unchanged.


## 2026-11-18 book without textual notes

The reader PDF now ends with the Dhaga readings. Its textual-notes appendix and the source/locator and research-administration lines on variant cards are omitted; their literal and bilingual explanations and interpretive qualifications remain. All550 primary readings, explanations and illustrations, all36 variant wordings, and the cover and introduction remain. Canonical JSON, source and rights records, website HTML, artwork and internal provenance are unchanged.

## 2026-11-18 website without textual notes

The website now shows the Dhaga readings, explanations and illustrations without textual-note, witness or origin panels. All36 recorded variant wordings remain visible, with the same29 available explanations and uncertainty qualifications retained in the book. Source locators and research-administration prose remain in canonical records. Web and print share a pure reader-content projection; this website update does not rebuild or alter the355-page PDF.

## 2026-11-18 proofreading of all550 readings

All550 entries received individual first and separate AI editorial reviews, including the Odia sayings, bilingual explanations and recorded variants. Supported spelling, grammar, translation and explanatory-prose corrections affect55 entries;495 remain unchanged. Forty entries retain explicitly qualified lexical or interpretive questions rather than guessed repairs. This is not a claim of human or native-speaker certification. All550 illustrations,36 variant wordings and original witnesses remain intact. The notes-free website and book are regenerated from these reviewed entries; detailed changes, evidence, limits and exact review bindings are recorded in `evidence/proofreading-550-2026-11-18/`. Release and live verification are recorded in the dated coordinator handoff.
