# Tier 4 (Q31–Q40) evidence curation notes

Curation date: **2026-12-30**. Worktree: `/Users/selman/Dev/FerihaTrivia-wt/tier-4`, branch `evidence/tier-4` (base `e44f8e0`).
All source URLs below were re-checked on 2026-12-30; all 17 unique source URLs in `evidence-build/tier-4.json` returned HTTP 200 (YouTube watch pages with a desktop browser UA). Raw downloads, native screenshots and 2× captures were kept outside the repo in `/private/var/folders/dv/0j33_2wn2vs9w999nfwg8r3m0000gn/T/opencode/feriha-work/tier-4/` and are not committed.

## Method / common caveats

- **Screenshots:** live pages were rendered in installed Google Chrome 159 via Playwright (headless) at 1400 CSS px viewport and `deviceScaleFactor: 2`; final crops were downscaled to the contract sizes (never upscaled). Gazetepress and CNN Türk were captured with JavaScript disabled to avoid their cookie-consent overlays; the rest with JavaScript enabled after dismissing nothing (ADA Müzik's cookie bar and the Apple Music promo/region bars were excluded by cropping above them, not painted over). No text, graphics, play buttons or labels were added to any asset. Crops remove only page nav/ads/sidebars/empty chrome; masthead, date, headline, address and quoted paragraphs are retained on every document asset.
- **Video:** only official `Adını Feriha Koydum` YouTube uploads (`channel_id UCtkp8YehDHBNJ63CS9xwIQg`) are used. YouTube oEmbed for all four linked videos returns **401** and `yt-dlp -J` reports `playable_in_embed: false` / `False` (checked 2026-12-30), so all four are **`embed: false` link-out cards**. No Dailymotion card is shipped (see Q33-c). No audio was listened to by a human; song identification for Q33(a)/(c) rests on subtitle/caption tracks plus official titles/match to published lyrics, and is captioned accordingly as caption/paraphrase, not as a quoted lyric or an audio check.
- **Rights:** no asset in this tier is openly licensed. Every asset is a short credited excerpt (still, poster frame, article/document screenshot or link-out card) with the source URL recorded; rights remain with ADA Müzik, Apple, Med Yapım, Show TV, Gazetepress, CNN Türk, Callejeros Dizis, Onedio and their respective photographers/contributors. Med Yapım portraits and Onedio stills are hosted as credited short excerpts only.
- **Totals:** 19 entries (15 photos, 4 videos; 0 embeds, 4 link-out cards). 8 of 10 questions have at least one defensible asset; Q36 and Q39 are empty, and Q38 covers only its first part.

---

## Q31 — Album: 38 tracks; “Kader” → Turhan Yapıştıran; “Esaretin Böylesi” → Deniz Aksoy

Assets (2 photos, both `document`):

1. `q31-ada-muzik-kunye` — `assets/evidence/q31/q31-ada-muzik-kunye-1400.webp` (1400×850, 67 KB) + `-480.webp` (480×291, 14 KB).
   - Source: ADA Müzik official label blog, post “Adını Feriha Koydum” Dizi Müzikleri Albümü Ada Müzik Etiketi İle Yayımlandı, dated **Nisan 04, 2012**; captured 2026-12-30 from `https://adamuzikyapim.blogspot.com/2012/04/adn-feriha-koydum-dizi-muzikleri-albumu.html` (also reachable over `http`).
   - Proof scope: the label's own announcement states “38 eserin yer aldığı albümde iki eser hariç tüm müzikler Cem Tuncer - Nail Yurtsever imzası taşıyor. ‘Kader’ adlı eser Turhan Yapıştıran’a, ‘Esaretin Böylesi’ adlı eserin söz ve müziği Deniz Aksoy’a…” — proves **all three answer parts** (38 works; #3 Kader's composer Turhan Yapıştıran; #4 Esaretin Böylesi söz+müzik Deniz Aksoy). The crop also contains the masthead “ada müzik”, headline, date, album cover with “MÜZİK: NAIL YURTSEVER / CEM TUNCER”, and the adjacent paragraph naming Ercan Tanrıverdi–Murat Yapıştıran (recording) and Metin Kalaç (mix/mastering).
   - Credit: `ADA Müzik (resmî etiket blogu)`.

2. `q31-apple-music-liste` — `assets/evidence/q31/q31-apple-music-liste-1400.webp` (1400×880, 33 KB) + `-480.webp` (480×302, 7 KB).
   - Source: Apple Music album page `https://music.apple.com/tr/album/ad%C4%B1n%C4%B1-feriha-koydum-orijinal-film-m%C3%BCzi%C4%9Fi/896872835` (catalogue id 896872835), captured 2026-12-30.
   - Proof scope: album title “Adını Feriha Koydum (Orijinal Film Müziği)”, “Cem Tuncer, Nail Yurtsever”, “Soundtrack · 2014”, cover with “MÜZİK: NAIL YURTSEVER / CEM TUNCER”, and numbered rows: **3 Kader**, **4 Esaretin Böylesi (feat. Deniz Aksoy)** (tracks 1–11 visible). It corroborates the track numbering/order and the label's performer credit to Deniz Aksoy; it does not itself show the 38-track count (the crop stops above the Apple promo bar; the page metadata elsewhere carries 38 songs).
   - Credit: `Apple Music / ADA Müzik`.

Rejected/omitted: Qobuz album page (HTTP 403 to direct requests; not retried), Discogs release (403/API 401), Opus3a/Deezer/Spotify listings (retailer/metadata feeds), Gerçek Pop 2012 news (secondary), Ada Müzik official audio videos `8XfZ-Mcu1CQ` (“Kader”, oEmbed 200, embeddable) and `aQjaoDPNUzg` (“Deniz Aksoy - Esaretin Böylesi”, oEmbed 200) — optional extra cards not needed because the two documents already cover all three parts; they could be added later if the parent wants an embeddable audio card (note “Kader” video names no composer).

Gaps/wording notes: Apple's digital release line shows 2014 (℗ 2012 ADA MÜZİK per page metadata) while the label blog is dated 4 April 2012 — not a contradiction for the answer. The 39th Altın Kelebek “Best Series Music” award mentioned in the question lead was **not checked** in this pass. The composer of #3/#4 comes from the label announcement (and other retailer metadata); Apple's row only says “feat. Deniz Aksoy” (performer).

---

## Q32 — Emir'in Yolu cast additions (4 actor↔role pairs)

Assets (1 photo, `comparison`):

1. `q32-emirin-yolu-kadro` — `assets/evidence/q32/q32-emirin-yolu-kadro-1400.webp` (976×1400, 149 KB) + `-480.webp` (480×689, 46 KB).
   - Source: Med Yapım official series page `https://medyapim.com/tv-programlari/adini-feriha-koydum/` (Turkish page; `/en/` equivalent also live). The four producer-published portraits (800×1147 JPEG each, HTTP 200 on 2026-12-30): `https://medyapim.com/wp-content/uploads/2022/05/gizem-karaca.jpg`, `.../furkan-andic.jpg`, `.../zeynep-camci.jpg` (file `Zeynep-Camci.jpg`), `.../damla-debre.jpg`.
   - Composition: 2×2 side-by-side composite built locally from those four official portraits with no added text: top-left (a) Gizem Karaca, top-right (b) Furkan Andıç, bottom-left (c) Zeynep Çamcı, bottom-right (d) Damla Debre. Caption explicitly says “karşılaştırma” and maps positions.
   - Proof scope: the producer's page lists exactly these actor↔character pairs: Gizem Karaca → Güneş Sancaktar; Furkan Andıç → Selim; Zeynep Çamcı → Can; Damla Debre → Pınar. (Confirmed in page text and JSON-LD.)
   - Credit: `Med Yapım (yapımcı, resmî kadro sayfası)`.
   - Portrait note: Zeynep Çamcı's producer-supplied image is a magazine portrait with a tiny original magazine caption at bottom-left; left untouched (no added text, no retouching).

Rejected/omitted: official full episode 68 `8r30nVxu0ao` (old cast list in description, newcomers not named, timestamp unverified, oEmbed 401), Show TV “Emir'in Yolu” page 999 (only Gizem Karaca), MagazinSortie 2012 ensemble photo (image URL not extracted), Wikipedia/IMDb screenshots (tertiary).

Gaps/wording notes: Med Yapım gives no surnames — “Selim” and “Can” only. “Selim **Sarrafoğlu**” and “Can **Serter**” appear only in tertiary tables (tr.wikipedia; Habertürk 7 Sep 2012 names “Can” as police officer without surname). Damla Debre's role is called “Pınar” by Med Yapım and “Dadı” in some 2012 press. Captions deliberately do not assert the surnames.

---

## Q33 — Licensed songs ↔ episodes: (a) Uçurtmalar → 4; (b) Değmesin Ellerimiz → 12; (c) Kalp Ağrısı → 53; (d) Dua → 67 death scene

Assets (3 `video` link-outs + 1 `document` photo):

1. **(a)** `q33-ucurtmalar-bolum-4` — YouTube `KrLItbrSnZs` “Adını Feriha Koydum 4. Bölüm” (channel Adını Feriha Koydum, uploaded 2018-04-04, 6865 s, oEmbed 401 → `embed:false`). `start: 6738` (01:52:18), `end: 6859` (01:54:19), `sourceUrl: https://www.youtube.com/watch?v=KrLItbrSnZs&t=6738s`.
   - Poster: `q33-ucurtmalar-bolum-4-poster-640.webp` (640×360, 9 KB) from a fresh 720p capture at **01:52:39** (6759 s, inside the excerpt, before any credit overlays; red-lit Feriha smiling). 720p section `*6732-6862` downloaded with `yt-dlp`; time offset confirmed by matching the frame at section +43 s to the dossier's 360p frame at 01:52:55.
   - Verified excerpt: Turkish auto-caption VTT (saved during research) has the song-lyric lines from `01:52:18.440` (“yara izi”) through `01:54:19.420`; the lines match Teoman's “Uçurtmalar” lyrics, and the caption only says the auto-caption carries the lyrics (no quotation marks, no audio-listen claim). Scene runs to ~01:52:47 (“4. BÖLÜM SONU”), then credit-name overlays (Merve Girgin, Fatih Aksoy) and end-credit rolls through the excerpt.

2. **(b)** `q33-degmesin-ellerimiz-bolum-12` — YouTube `51c10PjcH-E` titled “Değmesin Ellerimiz - Model - Adını Feriha Koydum 12. Bölüm” (channel Adını Feriha Koydum, uploaded 2018-11-25, 270 s, oEmbed 401 → `embed:false`). `start: 0`, `end: 270`, `sourceUrl: https://www.youtube.com/watch?v=51c10PjcH-E`.
   - Poster: `q33-degmesin-ellerimiz-bolum-12-poster-640.webp` (640×360, 8 KB) from 720p download at 00:08 (Emir close-up). Whole clip checked via contact sheets: it is a montage of Feriha–Emir scenes from the series; no captions/subtitles; no baked text in frames.
   - Proof scope: the official channel itself pairs Model's “Değmesin Ellerimiz” with episode 12 in the clip title. We did not listen to the audio.

3. **(c)** `q33-kalp-agrisi-bolum-53` — YouTube `_A8LHB1qTgY` “Adını Feriha Koydum 53. Bölüm” (channel Adını Feriha Koydum, uploaded 2018-04-22, 6439 s, oEmbed 401 → `embed:false`). `start: 6325` (≈01:45:25), `end: 6430` (01:47:10), `sourceUrl: https://www.youtube.com/watch?v=_A8LHB1qTgY&t=6325s`.
   - Poster: `q33-kalp-agrisi-bolum-53-poster-640.webp` (640×360, 9 KB) from 720p capture of `*6312-6434` at section +13 s = **6325 s** (Feriha close-up in night street, no overlay).
   - Verification: official Dailymotion mirror metadata checked via API/oEmbed on 2026-12-30: clip `xa1qr1s` titled “Seninle Şöyle Sabaha Kadar - Adını Feriha Koydum 53. Bölüm”, owner `x265cq8`, `owner.url = https://www.dailymotion.com/AdiniFerihaKoydumDizisi` (the official mirror named in SCHEMA), `allow_embed: true`, oEmbed 200. Its subtitle track (`und` VTT, saved in research) carries dialogue up to 04:18.140 and then Kalp Ağrısı lyrics from **00:04:19.540** (“Eyvah başladı yine o sızı”) to 00:06:04.940. Frame match: Emir close-up at Dailymotion 4:15 (255 s) = YouTube ep 53 1:45:20 (6320 s, verified in `ep53_8s.png`); YouTube 1:45:25 (6325 s) = Feriha street close-up, matching Dailymotion ~4:19–4:20. YouTube end-credit overlay begins at ~1:45:35 (6335 s); Med Yapım card follows by 6430 s. Mapping is approximate (± a few seconds); not audio-listened.
   - Why the YouTube card instead of the Dailymotion embed: the Dailymotion 720p HLS manifest returned HTTP 403 from this host, so only a 512×288 download of `xa1qr1s` was available; its official 720p thumbnail has baked title text naming the *other* song (“Seninle Şöyle Sabaha Kadar”) and its clean 720p first frame is at 0:00 (a different scene), so a clean 640×360 poster at the actual 4:19 start could not be produced without upscaling. The YouTube full-episode card gives an exact 720p start frame and avoids landing viewers on a Dailymotion title that names a different song. If the parent prefers the embeddable Dailymotion card later, it exists (`embed:true`, start 259, end 373) but needs a poster decision.

4. **(d)** `q33-gazetepress-dua` — `assets/evidence/q33/q33-gazetepress-dua-1400.webp` (1400×1180, 62 KB) + `-480.webp` (480×405, 11 KB), `visualKind: document`.
   - Source: Gazetepress, 29.06.2012, “FERİHA'NIN DÜĞÜNÜNDE ÇALAN ŞARKI ‘KUTLAMA’, ÖLÜMÜNDE ÇALAN ŞARKI İSE ‘DUA’ OLDU”, `https://gazetepress.com/2012/06/29/ferihanin-dugununde-calan-sarki-sezen-aksunun-kutlamasiydi/`, captured 2026-12-30 (JS disabled, hence the raw `[youtube ...]` shortcode text visible in the article).
   - Proof scope: “Feriha vurulduğu anda herkes yine Sezen Aksu'nun sesini duydu. Bu kez ünlü sanatçının Dua adlı parçası çaldı.” Also says Kutlama played at the wedding dance and describes the scene as the season finale. It does **not** name an episode number or any “68. gala” use. Caption says so.

Rejected/omitted: Teoman/Sezen Aksu/Model/Günseli Deniz official song-only videos (prove the songs exist, not the episode placement), fan re-uploads (`fR9lQurIRng`, etc.), full ep 12/67 as extra cards, the “68. bölüm galası” claim (unverified).

Gaps/wording notes: **(d)** Key answer's “67. final / 68. gala” and key evidence's “67. bölümdeki düğün finalinden 68. bölüme geçişte kullanılır” are only half-supported: Gazetepress documents Dua at Feriha's shooting/death in the season finale; the official clip `y8wBY-BOsIw` places Feriha's death in **67. bölüm** (see Q38), but no checked source confirms Dua's use in a “68. gala”. Recommend the parent hedge/remove the “68. gala” half. Gazetepress also says Kutlama played during the wedding dance (not contradictory to key, which only claims Dua). **(a)** caption rests on YouTube auto-captions (ASR) corroborated by matching published Uçurtmalar lyrics; no human audio check. **(c)** start/end approximate; Dailymotion clip title mismatch documented above.

---

## Q34 — Universities: Bilgi first? → permanent Beykent?

Assets (2 photos, both `document`; fan-guide attributed):

1. `q34-bilgi-callejeros` — `assets/evidence/q34/q34-bilgi-callejeros-1400.webp` (1400×1385, 134 KB) + `-480.webp` (480×475, 27 KB). Source `https://callejerosdizis.com/istanbul-bilgi-universitesi/` (CallejerosDizis, 26/05/2021, captured 2026-12-30). Page gives address “Emniyettepe, Kazım Karabekir Cd. No:13 D:2, 34060 Eyüp/İstanbul” and says: “Esta es la primera Universidad de los primeros episodios de la serie antes de cambiar a Beykent Üniversitesi…” Caption explicitly attributes to the fan guide.
2. `q34-beykent-callejeros` — `assets/evidence/q34/q34-beykent-callejeros-1400.webp` (1114×1400, 123 KB) + `-480.webp` (480×603, 36 KB). Source `https://callejerosdizis.com/beykent-universitesi/` (CallejerosDizis, 23/05/2021). Address “Ayazağa, Hadım Koruyolu Cd. No:19, 34398 Sarıyer/İstanbul”; text says it is the second university after a location change from Bilgi and “termina siendo la universidad definitiva hasta la finalización de la serie.”

Proof scope: these two pages directly document the **key's order and districts** (Bilgi/Eyüp first, Beykent/Sarıyer permanent) — but they are a **fan location blog**, the same source cited by `key.json`. No official university or producer statement about filming was found.

Credible corroboration checked but not shipped:
- Hürriyet Mahmure gallery “Diziler nerede çekiliyor?” (`https://www.hurriyet.com.tr/mahmure/galeri-diziler-nerede-cekiliyor-34936926`, created 2012-10-09) contains the same text as the dossier's Habertürk item: “Adını Feriha Koydum… Dizi Etiler'de çekiliyor, okul sahneleri için ise Bilgi Üniversitesi ile Beykent Üniversitesi kullanılıyor.” It is a 70-item long-scroll gallery; the Feriha entry sits ~17,000 px down and cannot be captured with masthead/headline/date in one contract-sized image without compositing, so it was not shipped. Confirms both universities used for school scenes; says nothing about order or districts.
- Sabah/SonDakika 06.09.2011 “İstanbul Dizi Seti Oldu” (`https://www.sondakika.com/magazin/haber-istanbul-dizi-seti-oldu-2972171/`): “Feriha'nın üniversite ortamı içinse set olarak Bilgi Üniversitesi'nin **Kuştepe kampusü** ve Beykent Üniversitesi kullanılıyor.” Contradicts the “Eyüp” district (Kuştepe campus is in Şişli). Not shipped as an answer asset because it contradicts the keyed option; flagged below.
- Habertürk 13.04.2013 gallery `https://www.haberturk.com/galeri/diger/426512-hangi-dizi-nerede-cekiliyor` now HTTP 301-redirects to the Habertürk homepage; no live copy at that URL on 2026-12-30. Internet Archive was temporarily offline (checked).

Gaps/wording corrections for parent: `key.json` Q34 evidence says “Yapım kayıtları ve çekim yeri rehberleri (callejerosdizis.com)…” — no production record was found; only the fan blog gives the order and “Eyüp”. Credible 2011 press (Sabah) names Bilgi's Kuştepe campus (Şişli), conflicting with “Eyüp”. Recommend hedging the district/order source or citing Callejeros explicitly as a fan guide. Campus photos of Bilgi/Beykent were omitted (venue exists ≠ filming).

---

## Q35 — Four filming venues (A'jia, 8th Hill, Kozanoğlu, ASM)

Assets (4 photos, all `document`; all from **Callejeros Dizis** fan location guide and captioned “Fan mekân rehberi Callejeros Dizis'e göre…”):

1. `q35-ajia-callejeros` — 1054×1400, 134 KB (+480×638, 42 KB); `https://callejerosdizis.com/ajia-hotel/` (27/05/2021). Address “Kanlıca Ahmet Rasim Paşa Yalısı, Halide Edip Adıvar Cd. D:No:27, 34810 Beykoz/İstanbul”; text: “Este es el primer hotel que podemos ver como propiedad de Haldun, padre de Cansu y en el cual Feriha comienza a trabajar como camarera en su restaurante… Hande decide celebrar su cumpleaños…”
2. `q35-8th-hill-callejeros` — 1217×1400, 158 KB (+480×552, 36 KB); `https://callejerosdizis.com/8th-hill/` (27/05/2021). Address “Kuruçeşme, Muallim Naci Cd. No:77 34345 Beşiktaş/İstanbul”; notes the club is now only ruins; text: “varios clubs que dan vida a Hills, el imperio nocturno levantado por Ünal Sarrafoğlu, esta ‘abandonada’ localización es la que aparece en buena parte de los primeros episodios.”
3. `q35-kozanoglu-callejeros` — 1342×1400, 158 KB (+480×501, 27 KB); `https://callejerosdizis.com/granja-kozanoglu-ciftligi-beykoz/` (13/04/2021). Address “Cumhuriyet Mh., Tambur Çk Sk No:13, 34829 Beykoz/İstanbul”; text: “Hande organiza una quedada de amigos en su casa de campo…”
4. `q35-asm-callejeros` — 1016×1400, 101 KB (+480×661, 31 KB); `https://callejerosdizis.com/anadolu-saglik-merkezi/` (27/05/2021). Address “Cumhuriyet Mah, 2255. Sk. No: 3, 41400 Gebze/Kocaeli”; text: “Este es el hospital habitual de la serie, el cual NO se encuentra en Estambul y en el que Emir y Feriha comparten «su banco»…”

Proof scope: the four pages are the exact source of the keyed mapping (key evidence itself cites callejerosdizis.com). Confidence is **low-to-moderate**: a single fan blog, no primary/official series-venue confirmation found. Every caption names the fan guide so the reader is not misled into thinking these are official statements.

Other leads checked, not shipped: A'jia Hotel official site (`https://www.ajiahotel.com/`, HTTP 200, address “Halide Edip Adıvar Cad. No:27, 34810 Kanlıca, İstanbul”; no mention of the series) and neoldu.com.tr 2015 listicle (corroborates A'jia/Feriha restaurant work); Anadolu Sağlık Merkezi official site (address in Gebze/Kocaeli; no series mention); Kozanoğlu official domain did not resolve; 8th Hill has no official site and is described as derelict. Official episode stills were not frame-matched to venues. No venue photos used as series proof.

Gaps: all four series↔venue links rest on Callejeros (A'jia additionally on a 2015 listicle and an A'jia “Kanlıca” address; ASM's Gebze/Kocaeli address is independently verifiable from the hospital's own site, though not the filming claim). The key's “A'jia Hotel’in adresi Türk butik otel kayıtlarıyla da doğrulanır” is true for the hotel/address, not for the filming claim.

---

## Q36 — Three recasts (Ünal Sarrafoğlu, Gülsüm, Tülin Atabeyli)

`media: []` — **no defensible media shipped.**

Reason: the recast pairs and episode ranges appear only in tertiary cast tables (tr.wikipedia, IMDb — which even differs in episode counts), a tertiary character page (televizyon gazetesi) and a 2011 fan-forum repost; Med Yapım's official site lists only Pelin Ermiş for Gülsüm and none of the other five actors. Official full episodes exist on the YouTube channel, but no on-screen credit or verified before/after frames were captured (would need frame-level face/credit verification across ep 15/24/25). Per brief, left as a documented gap rather than padded with Wikipedia screenshots. Key wording “Resmî kadro listeleri üç oyuncu değişimini de doğruluyor” overstates: official pages only cover Pelin Ermiş; the other pairs are tertiary-sourced.

---

## Q37 — (a) Eda Ece guest role as Deniz; (b) Feyza Civelek (Lara) is daughter of screenwriter Melis Civelek

Assets (3 photos):

1. `q37-eda-ece-deniz` — `assets/evidence/q37/q37-eda-ece-deniz-1400.webp` (1200×1197, 32 KB) + `-480.webp` (480×479, 10 KB), `visualKind: frame`. Source image `https://img-s1.onedio.com/id-5fd71580f0a559ef10b5211e/rev-0/w-1200/h-1197/f-jpg/s-7a0b3eace9c4a42399f79d1d8065a1e9c45960f7.jpg` embedded in Onedio article (by “R.G.”, 14.12.2020) `https://onedio.com/haber/yildiz-argun-un-bilinmeyen-bir-yuzu-daha-varmis-biraz-esmer-ustelik-siyah-sacli-946846`, downloaded 2026-12-30. The article paragraph / image alt reads: “Adını Feriha Koydum dizisinde de konuk oyuncu olarak rol almış Eda Ece… ‘Zengin ve kötü köşk kadını’ imajı… saçlar arkadan… toplanmış; siyahlara bürünmüş…”. Proves: Eda Ece appeared in Adını Feriha Koydum as a guest actor (Onedio photo + text). **Does not prove the character name “Deniz”** — the Onedio text never names the role; “Deniz” comes only from tertiary sources (tr.wikipedia Eda Ece filmography, castmedya). Caption avoids asserting the role name.
2. `q37-feyza-civelek-lara` — `assets/evidence/q37/q37-feyza-civelek-lara-1400.webp` (800×1147, 27 KB; original producer portrait, not upscaled) + `-480.webp` (480×688, 13 KB), `visualKind: portrait`. Source `https://medyapim.com/wp-content/uploads/2022/05/feyza-civelek.jpg` on the Med Yapım official cast page `https://medyapim.com/tv-programlari/adini-feriha-koydum/`. The page's cast list pairs “Feyza Civelek Lara”. Proves Feyza Civelek = Lara per producer. (Source image is 800×1147, below the 900 px landscape preference but acceptable as an official portrait; has a tiny grey source artifact at top-left, untouched.)
3. `q37-melis-civelek-cnn` — `assets/evidence/q37/q37-melis-civelek-cnn-1400.webp` (1256×1400, 87 KB) + `-480.webp` (480×535, 26 KB), `visualKind: document`. Source CNN Türk 26.12.2025 `https://www.cnnturk.com/magazin/kizilcik-serbetinin-senaristi-kimdir-feyza-civelekin-annesi-melis-civelek-kimdir-2360755`, captured 2026-12-30. Shows CNN Türk masthead, headline “Kızılcık Şerbeti'nin senaristi kimdir? Feyza Civelek'in annesi Melis Civelek kimdir?”, timestamp “26.12.2025 - 19:23”, and first paragraph: “Melis Civelek, Kızılcık Şerbeti'nde Nilay rolüne hayat veren Feyza Civelek'in annesidir.” Proves (c) mother + screenwriter. On the same page, lower down (not inside the crop) a paragraph reads: “Genç oyuncu Feyza Civelek'in annesi olan Melis Civelek 2011'de … Adını Feriha Koydum dizisinin senaristliğini yaparak senaristlik/yazarlık kariyerine başladı.” — supports the AFK screenwriting link, though not visible in the shipped crop.

Rejected/omitted: Wikipedia/castmedya/filmmakers.eu/tvyayinakisi screenshots for Eda Ece (tertiary); Haberler.com 2026 bio (secondary; same facts, less compact layout); no official video for Eda Ece's scenes (episode number unknown).

Gaps/wording notes: (a) role name “Deniz” and guest-role episode remain unverified from primary sources; key evidence says “Eda Ece … Deniz adlı bir karakterle konuk oyuncu olarak yer aldı” — supported only by tertiary filmography. (b) Med Yapım lists “Lara”, question says “Lara Atabeyli”; okay. (c) CNN Türk article proves the mother–daughter link and Melis's screenwriting career; the AFK co-writing credit is documented on the same page and in the official Dailymotion description (“ÖYKÜ-SENARYO: Melis Civelek, Sırma Yanık”).

---

## Q38 — Killer Halil; (b) Mehmet → Türkmenistan; (c) Gülsüm → Doğu Anadolu

Assets (1 video link-out):

1. `q38-feriha-katili-halil` — YouTube `y8wBY-BOsIw` “Feriha'nın ölümü - Adını Feriha Koydum 67. Bölüm” (channel Adını Feriha Koydum, uploaded 2021-05-06, 98 s, 2.0M views, oEmbed 401 → `embed:false`). `start: 0`, `end: 98`, `sourceUrl: https://www.youtube.com/watch?v=y8wBY-BOsIw`. Poster `q38-feriha-katili-halil-poster-640.webp` (640×360, 16 KB) from 720p frame at **00:45** (non-graphic wedding scene: tearful Feriha in white dress and flower crown facing Emir). Whole clip inspected via contact sheet: 0–~75 s wedding scene/close-ups, ~75–87 s white lace dress and blue sash, ~90–96 s cast promo card, black fades; no blood, wounds or graphic imagery. Official description: “Feriha, Halil tarafından vurularak öldürülüyor.” Proves part (a) killer Halil from the rights-holder's own channel.

No assets for (b) Türkmenistan or (c) Doğu Anadolu: both appear only in a 9 Sep 2012 personal blog review (“Sakalda Keramet Olsa”: “Mehmet de ayrılmış diziden ve Türkmenistan'a uçmuş sözde…”; “Gülsüm kızımız öğretmen olmuş, doğuya gitmiş…”) and tertiary episode summaries (kistv.ru). No credible news/primary source found; official ep 68 `8r30nVxu0ao` exists (oEmbed 401) but no timestamp/cast was verified and its description does not mention Türkmenistan, Gülsüm's job or graves. Left as gaps; personal-blog screenshots were not shipped as evidence.

Wording corrections for parent: key Q38 evidence includes “Yavuz Sancaktar, Feriha'nınkiyle yan yana olan babasının mezarını ziyaret etti. Zehra da kurşunlarda öldü; ancak ona bir mezar gösterilmedi.” — the dossier could not verify Yavuz's father's grave beside Feriha's in any source checked; the “no grave for Zehra” line is only in the 2012 personal blog. Also the question's “68. bölüm galasında” wording is not directly corroborated; both should be flagged/reviewed.

---

## Q39 — Time-jump recasts: Ömer Yılmaz (Artun Çağlar → Onur Kaya), Can (Kaan Olcay → Doruk Özdemir)

`media: []` — **no defensible media shipped.**

Reason: the two recasts rest on tertiary cast tables (tr.wikipedia, IMDb) plus a 2014 Diziler.com interview with Doruk Özdemir confirming he played Emir's brother Can in Emir'in Yolu (and joking about confusing his script with “polis Can”). No primary end-credit or on-screen cast card was captured; official early episodes and ep 68 exist on the channel but no timestamp/credit verification was done. Name variants conflict across sources: key's “Kaan Olcay” vs IMDb “Fikret Kagan Olcay”; key's “Onur Kaya” vs IMDb/Fav10 “Onay Kaya”. Flag to parent; do not “correct” without primary credits. Omitted rather than padded with Wikipedia screenshots.

---

## Q40 — Art direction: mismatched chairs, Ömer on a stool, Feriha's fabric wardrobe, large gold mirror

Assets (2 photos, both `visualKind: frame`):

1. `q40-yilmazlar-yemek-masasi` — `assets/evidence/q40/q40-yilmazlar-yemek-masasi-1400.webp` (1200×674, 93 KB) + `-480.webp` (480×270, 29 KB). Source: Onedio article “İnsandaki Tüm Mutluluğu Pipetle Ruhundan Emen Feriha'nın Odası The Sims 4'te Her Detayıyla Yeniden Yaratıldı” (`https://onedio.com/haber/insandaki-tum-mutlulugu-pipetle-ruhundan-emen-feriha-nin-odasi-the-sims-4-te-her-detayiyla-yeniden-yaratildi-1090387`, author “Croft – Onedio Üyesi”, published **26.08.2022 12:30**), image `https://img-s3.onedio.com/id-63088c1f992ab47b0451a418/rev-0/w-1200/h-674/f-jpg/s-5c0ca27163e7134992cd520a83326590d20d3236.jpg`, 1200×674 JPEG 200, downloaded 2026-12-30. Article text: “…En küçük çocuk masaya zar zor yetişebildiği bir taburede, evin her bireyi ise ayrı ayrı, takım olmayan sandalyelerde yemek yiyorlar.” Image shows Yılmaz family at round table: Zehra on a black slat-back chair, Feriha on a wooden folding chair, Rıza on a different wooden armchair, Ömer (back to camera) on a low stool with white lace cover. Proves mismatched chairs + Ömer's stool.
2. `q40-ferihanin-odasi` — `assets/evidence/q40/q40-ferihanin-odasi-1400.webp` (1200×648, 55 KB) + `-480.webp` (480×259, 19 KB). Same Onedio article, image `https://img-s1.onedio.com/id-63088db1992ab47b0451a41f/rev-0/w-1200/h-648/f-jpg/s-3b5999ffb82335f165d216dfc9184941a2fa2982.jpg` (found via the page's `srcset`; the 600×324 variant quoted in the dossier was just the smallest; 1200×648 JPEG 113 KB, downloaded 2026-12-30). Image shows Feriha on the phone by her bed; left, a bent/leaning fabric-covered wardrobe (red-brown patterned cover) piled with folded quilts/blankets; right, a large full-length mirror leaning on the wall with an ornate carved **gold-coloured frame**; small side table and wall clock. Article text mentions “Yamulmuş bez dolap üzerindeki devasa yastık yorgan yığını…”. Proves fabric wardrobe + large ornate gold-framed mirror.

Credit: `Onedio · 26.08.2022 (dizi karesi; kare © Medyapım–Show TV)`. The article credits no photographer for the episode stills; the platform article is by a user contributor. All rights reserved.

Rejected/omitted: official clips `kwZVFuKkRUE` (Yılmaz Ailesi 4. Bölüm, 1620 s; 720p/480p frames 0–30 s inspected: 0–8 s entrance with grocery bags, ~6–10 s wide room with set table and stool in background, 12–30 s Zehra/Rıza close-ups; doesn't show seated mismatched chairs as clearly as the Onedio still, and poster would be less relevant), `y6YLaWmvrUo` (Fakirhane Vlogu #29; stool moment not localized; thumbnail has baked text), `VAgGt5i4Rtk` (thumbnail only inspected), Sims 4 tweet/screenshots (fan content), official thumbnails with baked text.

Wording corrections for parent: `key.json` Q40 evidence says the Onedio review documented “görkemli altın varaklı ayna”. The Onedio article text **does not mention the mirror at all** (no “ayna”, “altın varak”); the still shows a large ornate **gold-coloured** carved mirror frame. “Altın varaklı” (gold leaf) is a material/technique claim the image cannot establish. Recommend softening the key wording (e.g., “altın renkli işlemeli çerçeveli dev ayna”) or attributing the descriptor to the answer option rather than to Onedio. Also note the Onedio piece is about a fan's Sims 4 recreation, not a production-design interview; its episode stills are nonetheless sourced show frames.

---

## Cross-tier summary for parent

| Q | Media count | Kind | Confidence / coverage |
|---|---|---|---|
| 31 | 2 | photo document ×2 | Strong all parts (label blog); numbering via Apple |
| 32 | 1 | photo comparison (4 official portraits) | Strong for 4 actor↔role; surnames not official |
| 33 | 4 | 3 YouTube link-outs (a,b,c) + 1 document (d) | Strong (a)(b); good/approx. (c); (d) Dua at 67 death scene, “68 gala” unverified |
| 34 | 2 | photo document ×2 (fan guide) | Moderate; order/district only fan blog; 2011 press conflict flagged |
| 35 | 4 | photo document ×4 (fan guide) | Low-moderate; single fan guide for all four mappings |
| 36 | 0 | — | Gap: no primary credit/frames verified |
| 37 | 3 | frame + portrait + document | Strong for Feyza/Lara and Melis/mother; Eda Ece guest role strong, role name Deniz tertiary |
| 38 | 1 | YouTube link-out | Killer Halil strong (official); (b)(c) only personal blog → gaps |
| 39 | 0 | — | Gap: tertiary tables + name variants |
| 40 | 2 | photo frame ×2 | Strong chairs/stool/wardrobe/mirror visible; “altın varaklı” not established by source text |

Flags to fix/hedge in `data/key.json` (not edited here, per brief): **Q33(d)** 68. gala; **Q34** Eyüp/order sourcing + Kuştepe conflict; **Q36** “Resmî kadro listeleri” overstatement; **Q38** Yavuz's father's grave unverified, (b)/(c) personal-blog-only; **Q39** name variants; **Q40** “altın varaklı ayna” attribution to Onedio text.
