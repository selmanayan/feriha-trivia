# Adını Feriha Koydum · Derin Trivia

50 soruluk, tamamen Türkçe, çoktan seçmeli bir bilgi sınavı. Beş zorluk seviyesi, birbirinden sinsi çeldiriciler, bölüm kanıtlı cevap anahtarı ve sınav sırasında mühürlü kalan üç rehber paftası içerir.

**Canlı site:** <https://selmanayan.github.io/feriha-trivia/>

> Resmî olmayan bir hayran projesidir. *Adını Feriha Koydum* (2011–2012) ve *Adını Feriha Koydum: Emir'in Yolu* (2012) üzerine hazırlanmıştır.

## Neler var?

- **50 soru, 5 seviye:** Tekrar İzleme Eşiği → Mikro Olay Örgüsü → Kesin Rakamlar ve Kült Replikler → Ses Mimarisi ve Gerçek Mekânlar → İmkânsız (devamlılık hataları, yayın anomalileri, 2026 hukuk tarihi).
- **Zor çeldiriciler:** Her soruda dört seçenek vardır; çeldiriciler doğru cevapla aynı türde, benzer uzunlukta ve yüksek derecede yakın kurgulanmıştır.
- **Otomatik puanlama ve unvan:** 50 soru sonunda puan 0–50 arasında hesaplanır; beş unvan basamağından biri kazanılır.
- **Bölüm kanıtlı cevap anahtarı:** Bir soruyu yanıtladığın anda doğrulanmış cevap, bölüm kanıtı ve varsa ilgili rehber paftası açılır.
- **Cevap dökümü:** Sınav sonunda 50 sorunun tamamı doğru / yanlış / boş olarak filtrelenip tek tek incelenebilir.
- **Rehber Atlası:** Kesit, kronoloji ve küresel yayın haritasından oluşan üç görsel pafta; sınav sırasında mühürlüdür.
- **Dayanıklı durum:** İlerleme, cevaplar ve süre tarayıcının `localStorage` alanında saklanır; sayfa yenilense bile sınav kaldığı yerden devam eder.
- **Bağımlılıksız:** Derleme adımı yoktur; saf HTML, CSS ve ES modülleriyle çalışır.

## Spoiler tasarımı

Soruları çözerken cevap anahtarının yanlışlıkla sızmaması için veri ikiye ayrılmıştır:

| Dosya | Ne zaman yüklenir? | İçerik |
| --- | --- | --- |
| `data/exam.json` | Sayfa açılırken | Seviyeler, unvanlar, soru metinleri ve dört seçenek. Doğru cevap işareti **yoktur**. |
| `data/key.json` | İlk cevap açıldığında, atlas açıldığında veya sınav bittiğinde | Doğru seçeneğin indeksi, doğrulanmış cevap, bölüm kanıtı ve rehber paftası künyeleri. |

Ek önlemler:

- Rehber paftalarının asıl dosyaları (`assets/atlas/*.webp`) yalnızca `data/key.json` içinden referans alınır. Ana sayfada yalnızca `assets/img/sealed-01…03.webp` adlı bulanık yer tutucular görünür.
- Seçenekler her denemede deterministik bir karıştırıcıyla yeniden sıralanır; doğru cevabın ekrandaki harfi (A–D) sabit değildir.
- Çeldiriciler doğru cevapla benzer uzunlukta ve yapıdadır; "hepsi", "hiçbiri" gibi eleyici seçenekler yoktur.
- Sınav sırasında seçenekler, ipucu, süre baskısı veya kısmi puanlama gösterilmez.

**Dürüst sınır:** Site tamamen statiktir. Merdiven altı spoiler kapısı ve tembel yükleme, meraklı bir kullanıcıyı caydırmak içindir; geliştirici araçlarını açan ya da depodaki `data/key.json` dosyasını doğrudan okuyan birini teknik olarak engelleyemez. Bu bir sınav bütünlüğü değil, arayüz deneyimi korumasıdır.

## Yerel çalıştırma

```bash
npm start            # http://127.0.0.1:4173 adresinde basit bir statik sunucu açar
# veya: python3 -m http.server 4173 --bind 127.0.0.1
```

`index.html` dosyasını doğrudan `file://` ile açmak çalışmaz; çünkü JSON dosyaları `fetch` ile yüklenir.

### Testler

```bash
npm test             # Node'un yerleşik test koşucusuyla 17 birim ve veri testi
```

Testler şunları doğrular: puanlama ve durum makinesi, bozuk kayıtların temizlenmesi, seçenek karıştırmanın deterministik bir permütasyon olması, 50 soru / 5 seviye bütünlüğü, cevap anahtarının eksiksizliği, seçenek uzunluk dengesi, doğru cevap konumlarının dağılımı ve rehber paftalarının yalnızca `key.json` üzerinden referans alınması.

## Proje yapısı

```text
.
├── index.html                  # Tek sayfalık kabuk: üst bar, <main>, alt bilgi, diyalog yuvaları
├── 404.html                    # Bilinmeyen yolları ana sayfaya yönlendirir
├── data/
│   ├── exam.json               # Sorular + seçenekler (cevapsız)
│   └── key.json                # Cevap anahtarı, kanıtlar, atlas künyeleri
├── assets/
│   ├── css/styles.css          # Tema, bileşenler, duyarlı düzen
│   ├── js/
│   │   ├── app.js              # Yönlendirme, görünümler, etkileşimler
│   │   ├── store.js            # Durum, localStorage, puanlama, karıştırma
│   │   ├── data.js             # Tembel JSON yükleme
│   │   └── atlas.js            # Spoiler kapısı + tam ekran pafta görüntüleyici
│   ├── atlas/                  # Üç rehber paftası (Türkçe edisyon, WebP)
│   └── img/                    # Favicon, OG görseli, bulanık mühürlü yer tutucular
├── tests/                      # Node test dosyaları
└── package.json
```

## Veriyi düzenleme

- **Soru metni / seçenekler:** `data/exam.json` → `questions[]`. Her sorunun `options` dizisi dört metin içerir.
- **Doğru cevap:** `data/key.json` → `answers["<id>"].correct`, `options` dizisindeki 0 tabanlı indekstir (0–3).
- **Kanıt:** `answers["<id>"].answer` (doğrulanmış cevap paragrafları) ve `answers["<id>"].evidence` (bölüm kanıtı paragrafları) dizileri.
- **Atlas:** `key.json` → `plates[]` ve ilgili soruda `answers["<id>"].plate` alanı.
- Değişiklikten sonra `npm test` çalıştırın. Yeni bir denemede seçenek sırası zaten yeniden karılır; yine de doğru cevabın dosyadaki konumunu tek bir harfe yığmayın.

## GitHub Pages

Site, `main` dalının kökünden doğrudan yayınlanır (Jekyll kapalıdır: `.nojekyll`). Herhangi bir derleme adımı veya ortam değişkeni gerekmez.

## Kaynak ve teşekkür

- Sorular, cevap anahtarı ve bölüm kanıtları, "Adını Feriha Koydum Deep Trivia" dosyasındaki 50 soruluk sınav bankasından Türkçeye uyarlanmıştır.
- Rehber paftaları, aynı dosyadaki üç görselin (bina kesiti, yapım/yayın kronolojisi, küresel yayın atlası) Türkçe edisyonudur.
- Dizi ve karakterler ilgili yapımcı ve hak sahiplerine aittir.
