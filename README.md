# Adını Feriha Koydum · Derin Trivia

50 soruluk, tamamen Türkçe, çoktan seçmeli bir bilgi sınavı. Beş zorluk seviyesi, dört seçenekli sorular, bölüm kanıtlı cevap anahtarı, cevap sonrası açılan fotoğraf ve video kanıtları ve sınav sırasında kilitli kalan üç görsel rehber paftası içerir.

**Canlı site:** <https://selmanayan.github.io/feriha-trivia/>

> Resmî olmayan bir hayran projesidir. *Adını Feriha Koydum* (2011–2012) ve *Adını Feriha Koydum: Emir’in Yolu* (2012) üzerine hazırlanmıştır.

## Neler var?

- **50 soru, 5 seviye:** Isınma → Olay Örgüsü → Kesin Ayrıntılar → Kamera Arkası → Uzmanlık. Her seviyede 10 soru vardır.
- **Açık Türkçe:** Sorular kısa bir bağlam, doğrudan bir soru ve gerekiyorsa en fazla dört etiketli alt sorudan oluşur. Çok parçalı sorularda seçenekler hizalanmış hücrelerle gösterilir.
- **İki adımlı cevap:** Önce bir seçenek işaretlenir, ardından “Cevabı kilitle”ye basılır. Böylece yanlışlıkla cevap kilitlenmez. Kilitlendikten sonra cevap değiştirilemez.
- **Anında geri bildirim:** Cevap kilitlenince doğru seçenek tam metniyle, bölüm kanıtı ve varsa ilgili rehber paftası gösterilir. “Sonraki soru” her zaman aynı konumda kalır.
- **Fotoğraf ve video kanıtı:** Cevap kilitlenince o soruya ait fotoğraf ve video kanıtları galeri olarak gösterilir. Fotoğraflar ışık kutusunda büyütülür; gömülebilir resmî videolar tıklandığında sayfa içinde oynatılır, diğer 52 video resmî YouTube bağlantı kartıdır: 50'si doğrulanmış bir saniyeye, 2'si 0:00'a bağlanır (Q33 Değmesin Ellerimiz 270 sn, Q38 Feriha'nın ölümü 98 sn; zaman damgası yalnızca `start > 0` iken eklenir). Görsel önizlemeler yerelden yüklenir; video oynatıcı yalnızca tıklamadan sonra oluşturulur. Videolar yeniden barındırılmaz; her kanıt hak sahibi künyesi ve kaynak bağlantısı taşır.
- **Soru haritası:** Beş seviyedeki tüm sorular tek ekranda görülür. Cevaplanan sorulara dönülebilir, kalan sorulara atlanabilir; sınav özeti, süre ve skor burada yer alır.
- **Cevap dökümü:** Sınav sonunda 50 soru doğru / yanlış / boş olarak filtrelenebilir, seviyeye göre daraltılabilir ve tek tek incelenebilir. Seviye kırılımındaki bir satıra basmak ilgili cevapları açar.
- **Rehber Atlası:** Kesit, kronoloji ve küresel yayın haritasından oluşan üç görsel pafta; sınav sırasında kilitlidir, spoiler uyarısı kabul edilerek açılabilir.
- **Dayanıklı durum:** İlerleme, cevaplar ve süre tarayıcının `localStorage` alanında `feriha-trivia-v3` anahtarıyla saklanır. Sayfa yenilense bile sınav kaldığı yerden devam eder.
- **Çalışma zamanı bağımlılığı yok:** Derleme adımı yoktur; site saf HTML, CSS ve ES modülleriyle çalışır. Yalnızca Node testleri için `happy-dom` geliştirme bağımlılığı kullanılır.

## Soru biçimi

Her soru `data/exam.json` içinde yapılandırılmış olarak tutulur:

```json
{
  "id": 1,
  "tier": 1,
  "lead": "Rıza Yılmaz, Etiler’de bir apartmanın kapıcısıdır.",
  "prompt": "Rıza’nın çalıştığı apartmanın ve tam karşısındaki parkın adı nedir?",
  "parts": [{ "label": "Apartman" }, { "label": "Park" }],
  "options": [
    { "id": "a", "cells": ["İlhanlı Apartmanı", "Etiler Kent Parkı"] }
  ]
}
```

- `lead` isteğe bağlıdır; kısa bağlam verir.
- `parts` isteğe bağlıdır; varsa her seçenekte aynı sayıda hücre bulunur.
- `options` her zaman dört seçenek içerir ve her seçeneğin kararlı bir kimliği (`a`–`d`) vardır. Doğru cevap işareti burada bulunmaz.

Yazım kuralları ve yayın öncesi kontrol listesi için [docs/turkce-kilavuzu.md](docs/turkce-kilavuzu.md) dosyasına bakın.

## Spoiler tasarımı

Soruları çözerken cevap anahtarının yanlışlıkla sızmaması için veri ikiye ayrılmıştır:

| Dosya | Ne zaman yüklenir? | İçerik |
| --- | --- | --- |
| `data/exam.json` | Sayfa açılırken | Seviyeler, unvanlar, soru metinleri ve dört seçenek. Doğru cevap işareti **yoktur**. |
| `data/key.json` | İlk cevap kilitlenirken, atlas açılırken veya sınav bittiğinde | Doğru seçeneğin kimliği (`correctId`), kısa cevap, bölüm kanıtı, rehber paftası künyeleri ve varsa fotoğraf/video `media` kayıtları. |

Ek önlemler:

- Rehber paftalarının asıl dosyaları (`assets/atlas/*.webp`) yalnızca `data/key.json` içinden referans alınır. Ana sayfada yalnızca `assets/img/sealed-01…03.webp` adlı bulanık yer tutucular görünür.
- Kanıt galerisinin fotoğraf, küçük resim ve poster dosyaları (`assets/evidence/qNN/…`) da yalnızca `data/key.json` içinden referans alınır; `data/exam.json` içinde `media` alanı bulunmaz ve çalışma zamanı kabuk dosyaları somut medya kimliği veya yolu içermez. `assets/js/evidence.js` yalnızca genel `assets/evidence/` doğrulama önekini taşır; gerçek medya kimlikleri, video kimlikleri, kaynak adresleri, açıklamaları ve alt metinlerine karşı taranır.
- Seçenekler her denemede deterministik bir karıştırıcıyla yeniden sıralanır; doğru cevabın ekrandaki harfi (A–D) sabit değildir. Kayıtlı cevaplar seçenek konumunu değil seçenek kimliğini tutar.
- Çeldiriciler doğru cevapla benzer yapıdadır; “hepsi”, “hiçbiri” gibi eleyici seçenekler yoktur.
- Soru ekranında ipucu, süre baskısı veya kısmi puanlama gösterilmez. Toplam skor ve geçen süre yalnızca Sorular haritasında görünür.

**Dürüst sınır:** Site tamamen statiktir. Spoiler kapısı ve tembel yükleme, meraklı bir kullanıcıyı caydırmak içindir; geliştirici araçlarını açan ya da depodaki `data/key.json` dosyasını doğrudan okuyan birini teknik olarak engelleyemez. Bu bir sınav bütünlüğü değil, arayüz deneyimi korumasıdır.

### Sürüm yükseltmesi ve eski denemeler

Seçenekler artık konum yerine kimlikle saklandığı için depolama şeması 3’e yükseltildi. Daha önce `feriha-trivia-v2` anahtarıyla kaydedilmiş bir deneme varsa yeni sürüm onu sessizce yorumlamaz; kaydı temizler ve kullanıcıya denemenin sıfırlandığını bildiren bir uyarı gösterir.

## Yerel çalıştırma

```bash
npm start            # http://127.0.0.1:4173 adresinde basit bir statik sunucu açar
# veya: python3 -m http.server 4173 --bind 127.0.0.1
```

`index.html` dosyasını doğrudan `file://` ile açmak çalışmaz; çünkü JSON dosyaları `fetch` ile yüklenir.

### Testler

```bash
npm install          # yalnızca test bağımlılığı: happy-dom (package-lock.json için npm ci da kullanılabilir)
npm test             # Node'un yerleşik test koşucusuyla 81 birim, veri, DOM ve kanıt testi
```

Testler şunları doğrular: puanlama, seçenek kimlikleri ve durum makinesi; bozuk kayıtların temizlenmesi; eski `v2` kayıtlarının algılanması; seçenek karıştırmanın deterministik bir permütasyon olması; 50 soru / 5 seviye bütünlüğü; yapılandırılmış soru şeması ve parça–seçenek hizası; cevap anahtarının eksiksizliği ve eski doğru seçeneklerle anlam eşliği; ipucu/başlık sızıntısı kontrolü; Türkçe metinlerde gereksiz vurgu sözcüklerinin bulunmaması; doğru cevabın uzunlukla öne çıkmaması; rehber paftalarının yalnızca `key.json` üzerinden referans alınması; kanıt galerisi verisinin şema, WebP boyut/bayt sınırları, kaynak bağlantıları, çok parçalı sorularda caption parça önekleri (`(a)`, `(a, b)`, `(a–c)`, `(Bağlam)`), karşılaştırma caption'larında `karşılaştırma` sözcüğü, yetim dosya ve sızıntı kontrolleri (`exam.json`, kabuk dosyaları ve `evidence.js`). DOM testleri; iki adımlı cevap kilitlemeyi, odak yönetimini, atlama ve erken bitirme onaylarını, boş sayılan soruları, seviye/durum filtrelerini, toplu aç–kapat etiketini, eski kayıt uyarısını, atlasın yükleme hatası sonrası kilitli kalıp yeniden denenebilmesini; kanıt galerisi kartlarını, ışık kutusunu (canlı bölge duyuruları dahil), tıklanınca yüklenen video oynatıcıyı ve önbellekten gelen bozuk görsel hatasını kapsar.

## Proje yapısı

```text
.
├── index.html                  # Tek sayfalık kabuk: üst bar, <main>, alt bilgi, diyalog yuvaları
├── 404.html                    # Bilinmeyen yolları ana sayfaya yönlendirir
├── data/
│   ├── exam.json               # Sorular + hizalanmış seçenekler (cevapsız)
│   └── key.json                # Cevap kimlikleri, kısa cevaplar, kanıtlar, atlas künyeleri
├── docs/
│   ├── EVIDENCE.md             # Kanıt galerisi bakımı, kaynak/atıf kuralları ve kapsam notları
│   └── turkce-kilavuzu.md      # Türkçe soru yazımı ve yayın öncesi kontrol listesi
├── assets/
│   ├── css/styles.css          # Tema, bileşenler, duyarlı düzen
│   ├── js/
│   │   ├── app.js              # Yönlendirme, görünümler, etkileşimler
│   │   ├── evidence.js         # Fotoğraf/video kanıt galerisi, ışık kutusu ve tıklanınca yüklenen oynatıcı
│   │   ├── store.js            # Durum, localStorage, puanlama, karıştırma
│   │   ├── data.js             # Tembel JSON yükleme
│   │   └── atlas.js            # Spoiler kapısı + tam ekran pafta görüntüleyici
│   ├── evidence/               # Soru klasörlerine (qNN/) ayrılmış WebP kanıt görselleri ve posterleri
│   ├── atlas/                  # Üç rehber paftası (Türkçe edisyon, WebP)
│   └── img/                    # Favicon, OG görseli, bulanık kilitli yer tutucular
├── tests/                      # Veri, durum, DOM, atlas ve kanıt testleri + eski cevap eşliği fixture'ları
└── package.json
```

## Veriyi düzenleme

- **Soru metni ve seçenekler:** `data/exam.json` → `questions[]`. Her sorunun `prompt`, isteğe bağlı `lead` ve `parts` alanları ile dört `options` kaydı vardır. Hücre sayısı `parts` sayısıyla aynı olmalıdır.
- **Doğru cevap:** `data/key.json` → `answers["<id>"].correctId`, doğru seçeneğin `a`–`d` kimliğidir.
- **Kısa cevap:** `answers["<id>"].answer`, doğru seçeneğin hücrelerini `parts` etiketleriyle aynı sırada yansıtır.
- **Kanıt:** `answers["<id>"].evidence` dizisi.
- **Kanıt galerisi (`media`):** `answers["<id>"].media` isteğe bağlı bir dizidir (1–4 öğe). Fotoğraflar `type: "photo"` (`src`, `thumb`, `width`, `height`, `visualKind`, `alt`), videolar `type: "video"` (`provider`, `videoId`, `title`, `channel`, `start`, `end`, `poster`, `posterWidth`, `posterHeight`, `embed`) alanlarını taşır; her öğede ortak `id`, `caption`, `credit`, `sourceLabel` ve `sourceUrl` bulunur. Yerel dosyalar `assets/evidence/qNN/` altında durur. Ayrıntılı şema, boyut sınırları, kaynak/atıf kuralları ve kapsam notları için [docs/EVIDENCE.md](docs/EVIDENCE.md) dosyasına bakın.
- **Atlas:** `key.json` → `plates[]` ve ilgili soruda `answers["<id>"].plate` alanı.

Değişiklikten sonra `npm test` çalıştırın. Seçeneklerin sırasını değiştirmek yerine kimlikleri ve `correctId` değerini birlikte güncelleyin.

## GitHub Pages

Site, `main` dalının kökünden doğrudan yayınlanır (Jekyll kapalıdır: `.nojekyll`). Herhangi bir derleme adımı veya ortam değişkeni gerekmez.

## Web Analytics

Site, çerez kullanmayan Cloudflare Web Analytics ile ölçülür. `index.html` içindeki beacon betiği, `data-cf-beacon` alanındaki `REPLACE_WITH_CLOUDFLARE_WEB_ANALYTICS_TOKEN` yer tutucusu gerçek site belirteciyle değiştirilene kadar veri toplamaz.

1. <https://dash.cloudflare.com> → **Web Analytics** → **Add a site**.
2. Site adı olarak `selmanayan.github.io` gir.
3. Panodaki `token` değerini `index.html` içindeki yer tutucuyla değiştir; değişikliği `main` dalına gönder.
4. Birkaç dakika içinde panoda ziyaretler görünmeye başlar.

## Kaynak ve teşekkür

- Sorular, cevap anahtarı ve bölüm kanıtları, "Adını Feriha Koydum Deep Trivia" dosyasındaki 50 soruluk sınav bankasından Türkçeye uyarlanmıştır.
- Sorular 2026 Aralık'ta daha kısa ve açık Türkçe için yeniden düzenlenmiş; her sorunun doğru seçeneği önceki sürümle eşleşecek şekilde korunmuştur.
- Rehber paftaları, aynı dosyadaki üç görselin (bina kesiti, yapım/yayın kronolojisi, küresel yayın atlası) Türkçe edisyonudur.
- Dizi, karakterler, fotoğraf ve video kanıtları ilgili yapımcı ve hak sahiplerine aittir; kanıt künyeleri ve kaynak bağlantıları `data/key.json` içinde tutulur. Bakım, atıf ve kaldırma talepleri için [docs/EVIDENCE.md](docs/EVIDENCE.md) dosyasına bakın.
