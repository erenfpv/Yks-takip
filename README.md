# YKS Takip

YKS çalışma süresi takip uygulaması. iPhone, Android telefon ve tablette çalışır.
Ne yaptığı [SPEC.md](SPEC.md) dosyasında yazar.

## Kurulum (bir kez, uygulama sahibi yapar)

### 1. Firebase
[Firebase ekranında](https://console.firebase.google.com/project/yks-takip-2a39e/overview) sırayla:

1. **Authentication → Sign-in method → Email/Password** seçeneğini aç. Alttaki "Email link" kapalı kalsın.
2. **Firestore Database → Create database.** "Production mode" seç. Yer olarak Avrupa'yı (`eur3`) seçebilirsin; bu sonradan değişmez.
3. **Firestore Database → Rules.** Oradaki metnin tamamını sil, [firestore.rules](firestore.rules) dosyasının tamamını yapıştır.
4. Yapıştırdığın metnin başında `return 'KODUN';` satırı var. **KODUN** yazan yere kendi davet kodunu yaz, tırnaklar kalsın. Sonra **Publish**'e bas.

Kod en az 8 karakter olsun; küçük İngilizce harf ve rakam kullan (ı, ş, ğ gibi harfler olmasın). Kodu GitHub'a yazma.
Değiştirmek istersen aynı satırdan değiştir; eski üyeler etkilenmez.
Kural metnini ileride yeniden yapıştırırsan kodunu da yeniden yazman gerekir. Yazmazsan yeni kimse kayıt olamaz.

### 2. GitHub
1. **Settings → General → Repository name:** `yks-takip` yap (küçük harf). Adres buna göre oluşur.
2. **Settings → Pages:** Source "Deploy from a branch", Branch `main`, klasör `/docs`, **Save**.

Birkaç dakika sonra adres açılır: https://erenfpv.github.io/yks-takip/

### 3. Bildirimler
17.30 ve 23.00 bildirimlerini, Cloudflare'de ücretsiz çalışan küçük bir program gönderir. Kurulumu bir kez yapılır. Bilgisayarda yapman daha kolay olur.
Kurmazsan uygulama eskisi gibi çalışır, yalnızca bildirim gelmez.

**A. Önce kural metni.** Yukarıdaki 1. bölümün 3. ve 4. adımını yap (metni yapıştır, **KODUN** yerine kendi kodunu yaz, **Publish**). Bildirim ayarı bu metin olmadan kaydedilmez.

**B. Firebase'den genel anahtarı al ve yerine yaz**
1. [Firebase ekranında](https://console.firebase.google.com/project/yks-takip-2a39e/overview) sol üstteki **dişli → Project settings** (Proje ayarları) → **Cloud Messaging** sekmesi. En üstte "Firebase Cloud Messaging API (V1)" yanında **Enabled** yazmalı; yazmıyorsa yanındaki üç noktadan aç.
2. Aşağıdaki **Web configuration → Web Push certificates** bölümünde **Generate key pair**'e bas. Çıkan uzun yazıyı (Key pair) kopyala. Bu yazı gizli değildir.
3. Soldan **Firestore Database → Data** sekmesine gir, **Start collection**'a bas.
4. **Collection ID** kutusuna `genel` yaz, **Next**.
5. **Document ID** kutusuna `bildirim` yaz. Altındaki **Field** kutusuna `anahtar` yaz, **Type** "string" kalsın, **Value** kutusuna kopyaladığın yazıyı yapıştır. **Save**.

**C. Firebase'den gizli anahtar dosyasını indir**
1. Yine **dişli → Project settings** → **Service accounts** sekmesi.
2. **Generate new private key → Generate key.** Bilgisayarına sonu `.json` olan bir dosya iner.

Bu dosya bütün kayıtlarına erişir. Kimseye gönderme; GitHub'a, sohbete ya da bir nota yapıştırma. Yalnızca aşağıda, Cloudflare'deki gizli kutuya girecek.

**D. Cloudflare'de programı kur**
1. [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) adresinde ücretsiz hesap aç. Kart bilgisi gerekmez.
2. Soldan **Workers & Pages**'e gir, **Create application**'a (ya da **Create**) bas. **Hello World** seçeneğini seç. Ad kutusuna `yks-bildirim` yaz, **Deploy**.
3. **Edit code**'a bas. Tarayıcı sayfayı Türkçeye çevirdiyse çeviriyi kapat; çeviri düğmeleri bozabilir. Açılan ekranda soldaki yazının içine tıkla, tamamını seç (Ctrl+A) ve sil. Hiç satır kalmasın.
4. [bildirim/worker.js](bildirim/worker.js) dosyasını aç, sağ üstteki kopyalama simgesine (**Copy raw file**) bas. Kopyaladığını Cloudflare'deki boş alana bir kez yapıştır. Buraya kural metni (`firestore.rules`) yapıştırılmaz. Sağdaki önizlemede "YKS Takip bildirim programı kurulu" yazmalı. Yazıyorsa **Deploy**'a bas. Yazmıyorsa 3. adıma dön: hepsini sil, dosyayı yeniden kopyalayıp bir kez yapıştır.

**E. Gizli anahtarı Cloudflare'e ver**
1. `yks-bildirim` sayfasına dön, **Settings → Variables and Secrets → Add**.
2. **Type**: Secret. **Variable name**: `SERVIS_HESABI`
3. İndirdiğin `.json` dosyasını Not Defteri ile aç, **tamamını** kopyala, **Value** kutusuna yapıştır. **Deploy**.
4. İndirdiğin dosyayı bilgisayarından sil, çöp kutusunu da boşalt. Yeniden gerekirse C adımından yenisini alırsın.

**F. Saatleri yaz**
1. Aynı **Settings** sayfasında **Trigger Events → Add → Cron Triggers** (bazı ekranlarda **Triggers → Cron Triggers**).
2. `30 14 * * *` yaz, ekle. Bu, Türkiye saatiyle 17.30'dur.
3. Bir kez daha ekle: `0 20 * * *`. Bu, 23.00'tür.

Saatlerin devreye girmesi 15 dakikayı bulabilir.

**G. Telefonda aç.** Uygulamada sağ üstteki simge → **Bildirimler → Bildirimleri aç**. iPhone'da uygulamayı önce ana ekrana ekle, oradan aç. Hemen bir örnek bildirim görürsün.

**"Bildirimler açılamadı" yazıyorsa** ve internetin çalışıyorsa genel anahtar eksik yapıştırılmıştır: B bölümünü yinele (`genel` içindeki `bildirim` kaydında `anahtar` alanını düzelt).

**Gelmezse:** Cloudflare'de **Settings → Trigger Events → View events**'e bak. Kırmızı satır varsa çoğunlukla gizli anahtar eksik yapıştırılmıştır: E adımını yinele. Satırlar yeşilse o gün işin bitmiş ya da programın boş olabilir. Yeni kurulan programın ilk satırları yarım saat sonra görünür.

**Anahtar başkasının eline geçtiyse:** C adımındaki sayfada **Manage service account permissions → firebase-adminsdk ile başlayan satır → Keys** bölümünden eskisini sil, yenisini alıp E adımını yinele.

`bildirim/worker.js` ileride değişirse, D bölümünün 3. ve 4. adımını yinelemen gerekir. Gerektiğinde söylenir.

## Telefona ekleme
- **iPhone, iPad:** Safari'de aç → Paylaş → **Ana Ekrana Ekle**.
- **Android:** Chrome'da aç → sağ üstteki üç nokta → **Ana ekrana ekle** ya da **Uygulamayı yükle**.

Önce ana ekrana ekle, sonra oradan açıp giriş yap. İlk açılışta internet gerekir, sonra internetsiz de çalışır.

## Geliştirme
Komutlar [CLAUDE.md](CLAUDE.md) dosyasında. Testler için Node 22+, Java 21+ ve Chromium gerekir.
