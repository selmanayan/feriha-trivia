# Kanıt Galerisi — Bakım, Kaynak ve Kapsam Notları

Bu belge, cevap kilitlendikten sonra gösterilen **fotoğraf ve video kanıtı** galerisinin bakımı için hazırlanmıştır. Tek tek tüm varlıkların künyesi, kaynağı ve sınırları `data/key.json` içindeki `answers["<id>"].media` kayıtlarında durur; burada yalnızca ortak kurallar, güncel kapsam ve bilinen boşluklar özetlenir. Soru metni ve seçenek yazımı için [turkce-kilavuzu.md](turkce-kilavuzu.md) dosyasına bakın.

## Amaç ve kapsam

- Kanıt galerisi, bir sorunun cevabını **doğrudan destekleyen** kısa görsel veya video alıntılarını gösterir. Süsleme, atmosfer görseli veya cevapla ilgisiz portre eklenmez.
- `media` isteğe bağlıdır. Bir soruda savunulabilir kanıt yoksa alan hiç eklenmez; 1–4 öğe sınırı vardır.
- Galerideki öğeler `evidence` metninin yerini almaz; metin ana anlatıyı verir, galeri görüntü/ses kanıtını sunar.
- Varlıkların tamamı yerel WebP dosyalarıdır (`assets/evidence/qNN/`). Video hiçbir zaman yeniden barındırılmaz: ya yerel posterli, tıklanınca yüklenen resmî gömme oynatıcı ya da zaman damgalı resmî kaynak bağlantısı kullanılır.

## Medya türleri ve şema

Her öğe düz bir JSON nesnesidir; tüm kullanıcıya dönük metinler Türkçedir. Ortak alanlar:

| Alan | Kural |
| --- | --- |
| `type` | `"photo"` veya `"video"` |
| `id` | Küresel olarak benzersiz, ASCII kebab-case slug: `qNN-<slug>` |
| `caption` | 30–280 karakter. Varlığın ne kanıtladığını sınırlarıyla anlatır; doğrulanmamış iddiayı gerçek gibi sunmaz. |
| `credit` | 3–120 karakter. Hak sahibi / yayıncı / kanal künyesi. |
| `sourceLabel` | 3–80 karakter. Bağlantı metni (ör. `Resmî ses videosu · 02:17`). |
| `sourceUrl` | Varlığın bulunduğu sayfanın mutlak `https://` adresi; YouTube'da zaman damgasıyla. |

**Fotoğraf (`type: "photo"`)**

| Alan | Kural |
| --- | --- |
| `src` | `assets/evidence/qNN/qNN-<slug>-1400.webp`; uzun kenar ≤ 1400 px, gerçek WebP, ≤ 400 KB. |
| `thumb` | `assets/evidence/qNN/qNN-<slug>-480.webp`; genişlik ≤ 480 px, aynı en-boy oranı (±1 px), ≤ 90 KB. |
| `width`, `height` | Pozitif tam sayılar; `src` WebP'nin gerçek piksel ölçüleriyle birebir aynı. |
| `visualKind` | `frame`, `document`, `location`, `portrait`, `comparison` (arayüzde Sahne karesi, Belge, Mekân, Portre, Karşılaştırma). |
| `alt` | 20–240 karakter; görüneni anlatır, “Fotoğraf:” veya “Görsel:” ile başlamaz. |

**Video (`type: "video"`)**

| Alan | Kural |
| --- | --- |
| `provider` | `"youtube"` veya `"dailymotion"`. |
| `videoId` | YouTube: 11 karakter `[A-Za-z0-9_-]`; Dailymotion: 6–10 karakter `[A-Za-z0-9]`. |
| `title` | 10–140 karakter; kaynak başlığı tanınabilir kalır. |
| `channel` | 2–80 karakter; resmî kanal adı. |
| `start` | Doğrulanan an, saniye (tam sayı ≥ 0). |
| `end` | İsteğe bağlı; `start`'tan büyük ve en fazla `start + 300` saniye. |
| `poster` | `assets/evidence/qNN/qNN-<slug>-poster-640.webp`; 640×360 WebP, ≤ 140 KB. Yalnızca yerel dosya; ilk yüklemede üçüncü taraf isteği yapılmaz. |
| `posterWidth`, `posterHeight` | `640` ve `360`. |
| `embed` | Boolean. `true` yalnızca gömme oynatma canlı doğrulandıysa (YouTube: oEmbed 200 + `yt-dlp -J` içinde `playable_in_embed: true`); şüphe varsa `false`. |
| `sourceUrl` | YouTube: `https://www.youtube.com/watch?v=<id>`; `start > 0` ise sonuna `&t=<start>s` eklenir (`start: 0` ise `t` olmaz). Dailymotion: `https://www.dailymotion.com/video/<id>` (isteğe bağlı `?start=<start>`). |

Arayüz davranışı (`assets/js/evidence.js`): `embed: true` kartı yerel poster üzerinde bir oynat düğmesidir; tıklanana kadar HTML'de `iframe` yoktur. Tıklanınca YouTube için `youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&playsinline=1&start=<start>[&end=<end>]`, Dailymotion için `dailymotion.com/embed/video/<id>?autoplay=1&start=<start>` (Dailymotion'da `end` parametresi yoktur) yüklenir. `embed: false` kartı doğrudan `sourceUrl` adresine açılan normal bir bağlantıdır. Fotoğraflar ışık kutusunda büyütülür; tarayıcı önbelleğinden hata olarak dönen görseller (`complete && naturalWidth === 0`) beklemeden hata durumuna geçer.

## Görsel kurallar ve sınırlar

- Yalnızca resmî / hak sahibi kaynaklar kullanılır: yapımın ve resmî kanalların yüklemeleri, resmî etiket sayfaları, dönemin basın sayfaları. Fan yeniden yüklemeleri, rastgele YouTube kanalları, Pinterest/Facebook kopyaları ve stok görseller kanıt olarak kullanılmaz.
- Varlıklar **büyütülmez veya yapay zekâ ile üretilmez**. 1400 px üstü kaynaklar küçültülür; kaynak zaten küçükse dürüst ölçüsüyle kaydedilir ya da hiç eklenmez.
- Kırpma yalnızca tarayıcı arayüzü, reklam, mektup kutusu boşluğu ve ilgisiz kenar payı için yapılır. Kaynağı belli eden masthead, manşet, tarih, künye, altyazı ve ekran yazıları korunur. Görsele metin, grafik, oynat simgesi veya yapay çerçeve eklenmez; gerçek ekran görüntüsü “temiz belge” gibi yeniden çizilmez.
- Ekran görüntüleri canlı sayfadan alınır; çerez/izin katmanları yalnızca kapatılır, makale metni değiştirilmez. Reklam yer tutucuları veya sayfanın kendi boş alanları olduğu gibi kalabilir.
- Hassas konular: intihar/self-harm, işkence, cinsel içerik, yaralanma veya gerçek kişilerin tıbbi tedavisi gösterilmez. Bu konularda (ör. Q42, Q14, Q46) metin belgesi, manşet, resmî özet veya zararsız geniş plan tercih edilir.
- `comparison` yalnızca kaynaklı karelerden ve açıklamada yan yana birleştirme olduğu belirtilerek kullanılır.
- `assets/evidence/` altında yalnızca `key.json` içinde referans verilen dosyalar bulunur; yetim dosya, yanlış klasör veya beklenmeyen uzantı testlerde hata verir. `data/exam.json` ve çalışma zamanı kabuk dosyaları `media` verisini, medya kimliklerini veya `assets/evidence` yolunu sızdırmaz.

## Kapsam özeti (30 Aralık 2026)

- **47 / 50 soru** en az bir kanıt öğesine sahip.
- **106 öğe = 52 fotoğraf + 54 video.**
- 54 videonun **2'si gömülebilir resmî YouTube videosu**, **52'si zaman damgalı resmî YouTube bağlantı kartı** (`embed: false`).
- **0 Dailymotion gömme öğesi** yayımda (arayüzde genel Dailymotion desteği korunur, ancak doğrulanmış oynatma olmadan kullanılmaz).
- Gömülebilir iki video, Q31'deki albüm belgelerinin yanında duran Ada Müzik resmî ses videolarıdır: `8XfZ-Mcu1CQ` (“Adını Feriha Koydum / Kader #adamüzik”, 137 sn) ve `aQjaoDPNUzg` (“Adını Feriha Koydum / Deniz Aksoy - Esaretin Böylesi #adamüzik”, 133 sn). İkisinde de `start: 0`, `end` gerçek süre, `embed: true`; posterler resmî `maxresdefault` görselinin 640×360'a küçültülmüş halidir.
- Medya dağılımı sorulara göre değişir; Q31 dört öğeyle sınırı kullanır. Öğe sayısı 1–4 arasındadır.

### Boş bırakılan sorular

| Soru | Neden boş? |
| --- | --- |
| **Q3** (Günce’nin sırrı) | Koray + hamilelik + kürtajı birlikte doğrulayan resmî klip, altyazı veya belge bulunamadı. Resmî 11. bölüm klibi bu ayrıntıları adlandırmıyor; paparazzi klipleri yalnızca fotoğraf planını gösteriyor. Hassas konu olduğundan görsel/tıbbi dolgu da kullanılmadı. |
| **Q36** (Üç oyuncu değişimi) | Değişim çiftleri yalnızca üçüncül kadro tablolarında (Vikipedi/IMDb) görünüyor; yapımın resmî kadro sayfası yalnızca Pelin Ermiş’i doğruluyor. Öncesi/sonrası yüz veya ekran künyesi doğrulanmış kare bulunamadı. |
| **Q39** (Ömer ve Can’ın oyuncuları) | Zaman atlaması kadro değişimleri üçüncül tablolara dayanıyor; kaynaklar arasında ad varyantları var (`Kaan Olcay` / `Fikret Kagan Olcay`, `Onur Kaya` / `Onay Kaya`). Birincil künye doğrulanmadı. |

## Kısmi veya doğrulanmamış alt iddialar

Soru ve cevap anahtarındaki doğru seçenek kimliği ile hücreler bu düzeltmelerde korunmuştur. Aşağıdaki notlar, kanıt metinlerinin ve galerinin neyi kanıtladığını, neyin hâlâ tartışmalı olduğunu gösterir.

| Soru | Durum / not |
| --- | --- |
| **Q1** | Kanıt metni Callejeros Dizis’in adresini “Çal Hasan Sk. No:4” olarak verir; TN Live fotoğrafındaki giriş kemerinde **“AKSOY AP B BLOK NO 6”** yazar. Kapı fotoğrafı No:4 iddiasını göstermez. Parkın adı Callejeros’a dayanır; farklı harita/yer adları da dolaşımda. |
| **Q2** | `evidence` içindeki “Mor... Dolabında bile hiç mor bir şey yok.” doğrudan alıntısı resmî altyazı veya ses kontrolüyle değil, ikincil bir altyazı transkriptiyle desteklenir; görsel klip yalnızca mor elbiseyi ve Zehra’nın tepkisini kanıtlar. |
| **Q4** | Mavi kuşak görüntüde açıkça doğrulanır; “aynı kişiyle ikinci kez evlenmeyi simgeler” anlamı yalnızca izleyici yorumudur ve `evidence` metninde de böyle çerçevelenir. Galeri bu anlamı iddia etmez. |
| **Q7** | (a) Night kulübü resmî klip ve Medyapım özetiyle desteklenir. (b) Yavuz’un dövme sorgusu klip/altyazıyla desteklenir; **boyun** yerleşimi 2012 fan bloguna dayanır, doğrulanmış karede Ece veya dövme görünmez. |
| **Q9** | (b) Emir’in baba olma ihtimali resmî klip başlığı, açıklaması ve görüntüsüyle desteklenir. (a) “Feriha’nın yemeğini zehirlemek” eylemi klip kapsamında görsel olarak doğrulanmadı; resmî klip başlığı Cansu’nun Emir ve Feriha’yı zehirlediğini söyler. |
| **Q10** | Gülsüm’ün parayı reddedip “Yattığın koltuktaki yastığı alabilir miyim?” diyerek yastığı istemesi resmî açıklama/görüntüyle kanıtlıdır. Soru seçeneği ve cevap metni **“Koray’ın kokusunu taşıyan yastık”** ifadesini korur; kokunun varlığı doğrulanamadı, kanıt metni ve galeri kokudan söz etmez. |
| **Q14** | Soru `lead`i düzeltildi: 16. bölümde **Aysun, Ünal’ı bir saat bekletir** (önceki metin tersini söylüyordu). Kanıt metni ve klip bu yönle uyumludur. |
| **Q18** | (b) anne/baba milliyetleri ve (d) “Sofi” hitabı klip/altyazıyla desteklenir. (a) **“Hasan’ın kızı”** bağlantısı gönderilen medyayla sözlü veya yazılı olarak kanıtlanmaz. |
| **Q23** | (a), (b), (c) videolarla desteklenir; (b) klipte “10 numaradaki çocuk” denir, Emir’in adı geçmez (kimlik bölüm bağlamına dayanır). **(d) 2 numaralı daire** için savunulabilir medya yoktur; oylama sahnesinde “sakini yurt dışında” ifadesi doğrulanmadı. |
| **Q25** | (a) 24:21 ve (b) Cansu İlhanlı kliplerle desteklenir. (c) Galeri “kocam Irak’a kamyon götürüyor, oğlumla ben varım”ı kanıtlar; cevap/şıktaki **“hasta oğlu yatakta”** ayrıntısı bu klipte yoktur. |
| **Q27** | Proje kuralı ve İlker’in burnunun kırılması kliplerle desteklenir. **“İlker şikâyetçi olmadı”** ayrıntısı bu klipte geçmez; üniversite süreciyle ilgili bağlam metne dayanır. |
| **Q28** | “Gerçek yüzünü göster” 59. bölümde Emir’in telefonda söylediği **parti parolasıdır**; misafirler bu parolayla girer. Önceki “afişle duyuruldu” iddiası doğrulanamadı ve kanıt metninden çıkarıldı. Soru, parça etiketi ve `answer` etiketi “parola” olarak güncellendi; seçenek hücreleri korundu. |
| **Q29** | “Ayda bir, bir buçuk lira” yüzey ifadesi, bağlamda **1.000–1.500 TL** olarak yorumlanır; iki ASR motoru da aynı yüzey biçimi verir, insan dinlemesi yapılmadı. “Mehmet’in borcuna” bağlantısı bağlamsaldır. |
| **Q30** | (a) kelebek repliği resmî klip başlığıyla (13. bölüm), (c) ve (d) 34. bölüm klibiyle desteklenir. **(b) “Sen değil saçını boyatmak…”** için doğrulanmış klip, zaman damgası veya konuşma bulunamadı; galeride karşılığı yoktur. |
| **Q31** | Ada Müzik belgesi 38 parçayı, 3. parça “Kader”in bestecisi Turhan Yapıştıran’ı ve 4. parça “Esaretin Böylesi”nin söz/müziği Deniz Aksoy’u gösterir. Yeni “Kader” videosunun başlığında parça adı ve Ada Müzik künyesi vardır; kapakta Nail Yurtsever ile Cem Tuncer müzik künyesi olarak görünür. Videonun kendisi 3. parçanın besteci künyesini vermez; bu bilgi için ADA Müzik belgesine bakılır. |
| **Q33** | (a) Uçurtmalar 4. bölüm, (b) Değmesin Ellerimiz 12. bölüm, (c) Kalp Ağrısı 53. bölüm desteklenir. (d) Dua’nın 67. bölüm finalinde Feriha’nın düğününde vurulduğu anda çaldığı Gazetepress’in 29.06.2012 tarihli haberine dayanır; cevap/şıktaki **“68. gala”** yarısı doğrulanamadı. |
| **Q34** | Üniversite sırası ve ilçeleri yalnızca Callejeros Dizis fan mekân rehberine dayanır; yapım kaydı bulunamadı. 2011’deki basın haberi Bilgi Üniversitesi’nin **Kuştepe (Şişli)** kampüsünü anıyor; Callejeros ve cevap anahtarı **Eyüp** diyor. Çelişki kanıt metninde belirtilir. |
| **Q36** | Galeri boştur. Oyuncu değişimleri üçüncül kadro tablolarına dayanır; yapımın resmî sayfası yalnızca Pelin Ermiş’i doğrular. Kanıt metni “Kadro kayıtlarına göre…” diye çerçevelenir ve resmî sayfanın kapsamını açıkça sınırlar. |
| **Q38** | (a) “Feriha’yı Halil vurdu” resmî kanal klip açıklamasıyla kanıtlıdır; Zülal’in (Beril Kayar) gelişi desteklenen ayrıntıdır. (b) Mehmet’in Türkmenistan’a yerleşmesi, (c) Gülsüm’ün Doğu Anadolu’da öğretmen olması ve (e) Zehra’nın kurşunlarda ölüp mezar gösterilmemesi yalnızca ikincil dönem incelemesi/özetlerine dayanır. (d) **Yavuz’un babasının mezarı** iddiası doğrulanamadı ve kanıt metninden çıkarıldı. |
| **Q39** | Galeri boştur; gerekçe yukarıdaki boş sorular tablosundadır. |
| **Q40** | Sandalyelerin uyumsuzluğu, Ömer’in alçak taburesi ve Feriha’nın bez dolabı Onedio metniyle ve karelerle desteklenir. Onedio yazısı aynadan söz etmez; karede görünen oymalı, **altın renkli** çerçeveli büyük boy aynasıdır. Cevap/şıktaki **“Altın varaklı dev boy aynası”** ifadesi (kaplama tekniği iddiası) korunmuştur ve kaynak metinle kanıtlanmaz. |
| **Q43** | 7,95 reyting rakamı yalnızca Onedio’nun 2026 tarihli derlemesine dayanır; TİAK tablosu değildir. “Sözleşmesi bitince diziden ayrıldı” ifadesi kaldırıldı; Hazal Kaya’nın Son Yaz - Balkanlar 1912’de Emine rolünü üstlendiği ve 2012 röportajında ekibin kendisi olmadan devam etme kararı aldığını söylediği belirtilir. Cevap/şık korunur. |
| **Q45** | Ahşap takoz ve Hazal Kaya’nın 1,58 m boyu dönemin basınıyla belgelenir. Çağatay Ulusoy için **1,84 m** yalnızca sonraki biyografi sitelerinde geçer; CNNTürk’ün 2014 tarihli haberi 1,90 m der, Kaya’nın 2011 alıntısı da “1.90!” der. 1,84 m ve “26 cm fark” için birincil/çağdaş kaynak bulunamadı; cevap/şık korunur. |
| **Q46** | Deniz Uğur kendi ifadesinde “peruk” değil **“protez saç”** kullandığını söyler; kanıt metni buna göre düzeltildi, cevap/şıktaki “Perukla döndü” ifadesi korundu. Vahide Perçin o dönemki kayıtlarda **Vahide Gördüm** adıyla anılır. Mor Çatı’nın kurucu ortağı olduğu iddiası Ayşegül Çıdamlı’nın sözü olarak aktarılır. |
| **Q47** | (a) Aynı T.C. kimlik numarası Onedio’nun ikincil derlemesindeki iki ekran fotoğrafına dayanır; ekranlar ÖSYM sonuç belgesidir. (b) Aynanın yansımasındaki stüdyo kamerası için yeterli çözünürlükte görsel veya doğrulanmış zaman damgası bulunamadı; galeride karşılığı yoktur. |
| **Q48** | (a) kaş yarası ve (b) sakal/tıraş farkı Hürriyet Mahmure’nin okur ihbarı karşılaştırma görselleriyle desteklenir. (c) 46. bölümdeki kartopu sahnesinde yüz yaralarının kaybolup geri gelmesi için kaynak bulunamadı; `evidence` metninde anılan Gecce ihbarı da doğrulanamadı ve galeride karşılığı yoktur. |
| **Q49** | ASR transkripti “Ne evet ne hayır diyemedim” kelimesini birebir vermez (“Hayır da diyemedim… Evet diyemedin. Hayır diyemedin.”). Kanıt metni tırnaklı alıntı yerine dolaylı anlatıma çevrildi: Feriha kabul edemediğini, evet ya da hayır diyemediğini ve yüzüğü evleneceği zaman takacağını söyler. Cevap/şık korunur. |
| **Q50** | Yeşil Kiraz benzerlik kararı, ziyaret ve 10 yıllık ana sponsorluk desteklenir. **(a) Davayı ilk Murat Dayıoğlu ile Cevdet Dayıoğlu’nun açtığı** bilgisi doğrulanamadı; 2011’deki haber dava açan taraf olarak Gülten Dayıoğlu’nu gösterir, 2026 haberleri Murat Dayıoğlu’nu yazarın avukatı olarak anar. Kanıt metninde bu açık not yer alır. |

## Kaynak, haklar ve gizlilik

- Dizi kareleri, basın sayfası ekran görüntüleri, fotoğraflar ve müzik videoları için açık lisans yoktur. Haklar Medyapım, Show TV, ADA Müzik, ilgili yayın kuruluşları, fotoğrafçılar ve katkıcılarda kalır.
- Bu depo yalnızca **kısa, künyeli alıntılar** barındırır: her öğede hak sahibi/kaynak `credit`, bağlantı metni `sourceLabel` ve kaynağa giden `sourceUrl` zorunludur. Tam video veya tam makale kopyası barındırılmaz.
- Video hiçbir zaman yeniden barındırılmaz. Gömme kartları yalnızca resmî oynatıcıyı (YouTube `youtube-nocookie.com` veya Dailymotion) tıklamadan sonra yükler; bağlantı kartları resmî kaynak sayfasına gider. İlk sayfa yüklemesinde üçüncü taraf isteği yapılmaz; poster ve küçük resimler yereldir.
- Hassas konularda (Q42 intihar; Q14/Q46 kanser ve tedavi; Q16/Q17 şiddet; Q48 yaralanma) yalnızca metin belgesi, manşet, resmî özet veya zararsız kare kullanılır; tıbbi görüntü, grafik yara veya mağdur yakın planı yoktur.
- **Kaldırma/düzeltme:** Hak sahibi bir varlığın kaldırılmasını veya künyesinin düzeltilmesini isterse GitHub deposunda (`selmanayan/feriha-trivia`) konu açabilir ya da depo sahibine ulaşabilir. Talep halinde ilgili dosya ve `key.json` kaydı kaldırılır; soru metni ve bağlantı kartı korunabilir.

## Gömme (embed) bulguları

- **Resmî dizi YouTube yüklemeleri:** İnceleme sırasında kontrol edilen tüm resmî `Adını Feriha Koydum` kanalı videoları oEmbed’de HTTP 401 ve `yt-dlp -J` içinde `playable_in_embed: false` döndürdü. Bu nedenle 52 video kartı `embed: false` bağlantı kartıdır.
- **Resmî Dailymotion aynası:** `AdiniFerihaKoydumDizisi` hesabındaki kopyalar oEmbed/API’de gömülebilir görünse de `geo.dailymotion.com/player.html` bu ağdan HTTP 403 döndürdü; oynatma gerçekten doğrulanamadığı için **hiçbir Dailymotion gömme öğesi yayımlanmadı**. `evidence.js` ileride doğrulanırsa kullanılmak üzere genel Dailymotion gömme desteğini korur (`end` parametresi gönderilmez).
- **Ada Müzik YouTube:** `8XfZ-Mcu1CQ` ve `aQjaoDPNUzg` 30.12.2026 tarihinde doğrulandı: kanal `Ada Müzik`, herkese açık, oEmbed HTTP 200, `playable_in_embed: true`, süreler sırasıyla 137 ve 133 saniye. İki video da Q31'de `embed: true`. Posterler resmî `maxresdefault` (1280×720) görselinden 640×360'a küçültüldü; arayüzde oynatıcı yalnızca tıklamada açılır.

## Doğrulama yöntemi ve sınırları

- Kanıt çalışması 30.12.2026 tarihinde yapıldı. Video kimlikleri, süreler, kanal ve gömme durumu `yt-dlp -J` ve YouTube oEmbed ile kontrol edildi; kareler resmî yüklemelerden `yt-dlp`/`ffmpeg` ile yerel olarak çıkarıldı, WebP'ye `cwebp` ile kodlandı ve yüklenen dosyalar görsel olarak incelendi.
- Konuşma kanıtı için YouTube otomatik altyazıları (ASR) başlangıç ipucu olarak kullanıldı; birçok bölümde yerel Whisper transkripsiyonu ikinci kontrol olarak çalıştırıldı. **Hiçbir klipte insan dinlemesi yapılmadı.** İki motorun ayrıştığı veya yalnızca ASR’ye dayanan replikler tırnak işareti kullanılmadan dolaylı anlatımla yazıldı; tırnaklı doğrudan alıntılar yalnızca resmî başlık/açıklama veya güvenilir altyazı desteğiyle sınırlandı. Zaman damgaları ASR kaynaklıysa ±1–2 saniye sapabilir.
- Belge ekran görüntüleri canlı sayfaların başlıksız (headless) tarayıcıda yakalanmasıyla alındı; masthead, başlık, tarih ve ilgili paragraf kırpma içinde tutuldu. Kaynak sayfaların zamanla değişebileceği unutulmamalıdır; kanıt bu nedenle yerel görselde dondurulur.
- Otomatik testler ağa çıkmaz. `tests/evidence-data.test.mjs` şemayı, gerçek WebP baytlarını ve ölçülerini, boyut sınırlarını, kaynak URL kurallarını, yetim dosya olmamasını ve `exam.json`/kabuk dosyalarına sızıntı olmamasını doğrular. `tests/evidence.test.mjs` galeri kartlarını, ışık kutusunu, tıklanınca yüklenen oynatıcıyı ve önbellekten gelen bozuk görsel hatasını kapsar. Gömme doğrulaması çevrimdışı testin parçası değildir; yeni video eklenirken canlı kontrol elle yapılmalıdır.

## Yeni kanıt ekleme veya değiştirme

1. **Kaynağı seç ve doğrula:** Yalnızca resmî/hak sahibi kaynağı kullan; zaman damgasını kare ve/veya altyazıyla kontrol et. Video eklenecekse `yt-dlp -J` ve oEmbed çalıştır; `embed: true` için oEmbed 200 + `playable_in_embed: true` şart.
2. **Dosyaları üret:** Fotoğraf için `-1400.webp` (≤1400 px uzun kenar, ≤400 KB) ve `-480.webp` (≤480 px genişlik, ≤90 KB) aynı oranda; video için `-poster-640.webp` (640×360, ≤140 KB). Dosya adları `assets/evidence/qNN/qNN-<slug>-…` kalıbına uymalı; büyütme veya yapay üretim yapılmamalı.
3. **`key.json`'a ekle:** İlgili `answers["<id>"].media` dizisine en fazla 4 öğe olacak şekilde ekle; kimlikleri benzersiz tut. `sourceUrl` kurallarına (YouTube'da `start: 0` ise `t` yok; `start > 0` ise `&t=<start>s`) ve metin uzunluk sınırlarına uy.
4. **Sınırları belgele:** Doğrulanamayan ayrıntıyı caption'a yazma; gerekiyorsa bu belgelerin “Kısmi veya doğrulanmamış alt iddialar” tablosuna ekle. Toplam öğe sayısı veya kapsam değişirse bu belgedeki özeti ve README'deki test sayısını güncelle.
5. **Test et:** `npm test` çalıştır. Kullanılmayan dosya bırakma (yetim dosya testi hata verir), `data/exam.json` içine `media` koyma ve geçici `evidence-build/` klasörünü depoya ekleme. Değişiklik yalnızca `key.json` ve `assets/evidence/` üzerinden yapılır; çalışma zamanı kodu veriye özel yol veya kimlik içermez.
