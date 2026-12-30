# Türkçe Soru Yazım Kılavuzu

Bu kılavuz, `data/exam.json` içindeki soruların ve seçeneklerin açık, doğal ve kolay okunur kalması için hazırlanmıştır. Zorluk, bilginin ayrıntısından gelir; cümlenin karmaşıklığından değil.

## 1. Soru kurulumu

Her soru üç katmandan oluşur:

1. **`lead` (isteğe bağlı):** Gerekli bağlamı veren en fazla iki kısa cümle. Cevabı veya seçeneklerdeki ayrımı sızdırmamalıdır.
2. **`prompt`:** Doğrudan sorulan soru. Tek başına okunduğunda ne istenildiği anlaşılmalıdır.
3. **`parts` (isteğe bağlı):** Yalnızca gerçekten birden fazla şey soruluyorsa kullanılan 2–4 kısa etiket. Seçenek hücreleri bu etiketlerle aynı sırada olmalıdır.

Kurallar:

- Önce durumu söyle, sonra sor. “...dığı ...ın ...si nedir?” gibi iç içe geçmiş tamlamalardan kaçın.
- Bir `prompt` en fazla iki doğrudan soru işareti içersin. Daha fazlası gerekiyorsa `parts` kullan veya soruyu böl.
- `prompt` hedefi 120 karakterin altında bir medyan, 180 karakterin altında 90. yüzdelik dilimdir; üst sınır 230 karakterdir.
- `lead` en fazla 240 karakter olsun. Bağlamı tekrarlamak yerine soruyu anlamak için eksik olan bilgiyi ver.
- “Tam olarak”, “kesinlikle”, “sinsi”, “şaşırtıcı”, “efsanevi”, “korkunç” gibi vurgu sözcükleri kullanma. Bunlar soruyu zorlaştırmaz; yalnızca gürültü üretir.
- Kapsamı açıkça belirt: hangi bölüm, orijinal dizi mi *Emir'in Yolu* mu, kurgu mu gerçek hayat mı?
- “Yukarıdaki”, “aşağıdaki” gibi ekran düzenine bağlı ifadeler yerine ilgili kişiyi veya olayı adıyla an.

## 2. Seçenek yazımı

- Her soruda dört seçenek ve tek doğru cevap vardır.
- Seçenekler aynı dil bilgisel yapıda olmalıdır: hepsi kısa ad, hepsi tam cümle veya hepsi aynı türden değer.
- Birden fazla parça varsa ortak etiketler `parts` içinde bir kez yazılır; seçenek hücrelerinde yalnızca değişen değer bulunur.
- Hücreler 100 karakteri geçmemelidir. Gereksiz “ve”, “olan”, “tam olarak” tekrarlarından kaçın.
- Doğru cevap uzunluk, ayrıntı zenginliği veya dil bilgisiyle öne çıkmamalıdır. Test, doğru seçenek tek başına en uzunsa uzunluk oranının 1,35'i aşmasını engeller.
- “Hepsi”, “hiçbiri”, “her zaman” gibi eleyici seçenekler kullanılmaz.
- Bir seçenek diğerinden yalnızca zor anlaşılır bir noktalama farkıyla ayrılmamalıdır.

## 3. Cevap ve kanıt

- `key.json` içindeki `correctId`, `exam.json` içindeki seçenek kimliğini (`a`, `b`, `c`, `d`) gösterir. Seçenekler her denemede karıştırıldığı için konum numarası kullanılmaz.
- `answer` dizisi, doğru seçeneğin hücrelerini aynı sırayla ve `parts` etiketleriyle yansıtır.
- `evidence` kısa bir açıklama ve bölüm kanıtı sunar. Kaynak tartışması ana anlatının önüne geçmemelidir.
- Fotoğraf ve video kanıtları `data/key.json` içindeki `media` alanında tutulur; şema, boyut sınırları ve kaynak/atıf kuralları için [EVIDENCE.md](EVIDENCE.md) dosyasına bakın.
- Cevap metni değiştirildiğinde `correctId` ve `answer` birlikte güncellenmelidir.

## 4. Yayın öncesi kontrol listesi

- [ ] Soru tek okumada anlaşılıyor ve ne sorulduğu tek cümleyle söylenebiliyor.
- [ ] `lead` cevabı sızdırmıyor.
- [ ] Dört seçenek birbirinden açıkça farklı; yalnızca biri kanıtla savunulabiliyor.
- [ ] Seçenekler kendi içinde aynı yapıda; doğru cevap uzunlukla belli olmuyor.
- [ ] Bölüm, sezon, isim ve tarih bilgileri kanıtla uyuşuyor.
- [ ] `answer` doğru seçeneğin hücrelerini eksiksiz yansıtıyor.
- [ ] Mobilde soru ve ilk seçenek ilk ekrana sığıyor.
- [ ] `npm test` geçiyor.

## 5. Yeni soru ekleme veya sıfırlama

- Soru sayısı 50 ve seviye başına 10'dur; yeni soru eklemek puan aralıklarını ve testleri etkiler.
- Daha önce `data/exam.json` içinde `correct`, `answer` veya `evidence` alanı bulunmaz. Bunlar yalnızca `data/key.json` içinde tutulur.
- Seçeneklerin sırasını değiştirmek yerine kimliklerini (`a`–`d`) ve `correctId` değerini birlikte güncelle.
- Şema değişikliklerinde `assets/js/store.js` içindeki `SCHEMA_VERSION` artırılır. Eski `feriha-trivia-v2` kayıtları yeni sürüme aktarılmaz; kullanıcıya bir kez bilgi verilir.
