# YKS Takip — ne yapıyoruz?

Bu dosya uygulamanın sözleşmesidir. Burada yazmayan bir özellik eklenmez.

| Bölüm | Durum |
|---|---|
| 2. İlk sürüm (giriş, kronometre, kayıt listesi, kalan gün, eşitleme) | yapıldı |
| 3. — 1. parça: üç sekme ve Denemelerim | yapıldı |
| 3. — 2. parça: Haftalık Programım | yapıldı |
| 3. — 3. parça: Programın grafikleri | yapıldı |
| 3. — 4. parça: Yeni görünüm, tablo ve ay grafiği | yapıldı |

Parçalar sırayla ve ayrı ayrı yapıldı. Yeni bir parça önce buraya yazılır, kullanıcı isteyince başlanır.

## 1. Amaç
YKS'ye hazırlanan öğrenci çalışma süresini tutar, denemelerini kaydedip gidişini görür, haftalık programını izler. Kayıtları bütün cihazlarında aynı görünür.

## 2. İlk sürüm (Kronometre sekmesi ve hesap)

### Kayıt ve giriş
- E-posta ve parola ile hesap açılır, girilir, çıkılır. Parola unutulursa e-postayla yenileme bağlantısı istenir.
- Hesap açıldıktan sonra **alan** (sayısal, eşit ağırlık, sözel, dil) ve **davet kodu** sorulur. Kod doğru değilse uygulama kullanılamaz, veri yazılamaz.
- Davet kodunu uygulama sahibi Firebase'de, kural metninin başındaki tek satıra yazar. Kod en az 8 karakterdir; depoya, siteye ya da bu dosyaya yazılmaz.
- Kod girilirken büyük/küçük harf ve baştaki, sondaki boşluk fark etmez.
- Kod değişirse eski üyeler etkilenmez.
- Alan sonradan uygulamadan değiştirilemez; ekranda bu açıkça yazar.
- Herkes yalnızca kendi kayıtlarını okur ve yazar. Bunu sunucudaki kurallar (`firestore.rules`) zorlar.

### Ders seçimi
- TYT ve AYT dersleri ayrı görünür. Dil alanında AYT yerine YDT vardır.
- Geometri, Paragraf ve Deneme ayrı seçenektir.

| Bölüm | Seçenekler |
|---|---|
| TYT (herkes) | Türkçe, Paragraf, Matematik, Geometri, Fizik, Kimya, Biyoloji, Tarih, Coğrafya, Felsefe, Din Kültürü, Deneme |
| AYT sayısal | Matematik, Geometri, Fizik, Kimya, Biyoloji, Deneme |
| AYT eşit ağırlık | Matematik, Geometri, Edebiyat, Tarih, Coğrafya, Deneme |
| AYT sözel | Edebiyat, Tarih, Coğrafya, Felsefe Grubu, Din Kültürü, Deneme |
| YDT dil | Yabancı Dil, Deneme |

### Kronometre
- Ders seçilir, **Başlat**'a basılır. Başlangıç saati o anda kalıcı olarak kaydedilir.
- Geçen süre her zaman "şimdi − başlangıç saati" ile hesaplanır. Uygulama kapansa, telefon kapansa da süre doğru kalır.
- Kronometre çalışırken yenisi başlatılamaz. Pomodoro, mola, duraklatma yoktur.
- Bir cihazda başlatılan kronometre öbür cihazda da görünür ve oradan durdurulabilir.
- İki cihaz da internetsizken ayrı ayrı başlatılmışsa ikisi de gösterilir; hiçbiri kendiliğinden silinmez.
- **3 saati geçen kayıt:** Durdur'a basılınca bitiş saati hemen kaydedilir, ama kayıt "onay bekliyor" olur. Kullanıcı süreyi onaylar, düzeltir ya da kaydı siler. Onaylanmadan listeye ve toplama girmez. Uygulama kapanırsa onay sorusu yeniden görünür.
- Bitiş saati başlangıçtan önce görünüyorsa (cihaz saati yanlış) kayıt atılmaz, süre kullanıcıya sorulur.

### Kayıt listesi
- En yeni üstte, gün gün gruplu. Her satırda ders, başlangıç–bitiş saati ve süre yazar. Gün başlığında o günün toplamı yazar.
- Gece yarısını geçen kayıt, başladığı güne yazılır.
- Ders ve süre sonradan düzeltilebilir. Süre 1 dakika – 24 saat arasında olur. Süre değişince başlangıç sabit kalır, bitiş değişir; bitiş gelecekte kalacaksa bitiş sabit kalır, başlangıç geri alınır.
- Kayıt silinebilir; silmeden önce sorulur. Eski kalmış ekrandan yapılan silme de doğru kaydı silemez.
- Önce son 50 kayıt gelir, "Daha eskileri göster" ile devam edilir.

### Kalan gün
- TYT: 19 Haziran 2027. AYT: 20 Haziran 2027. Dil alanında ikinci sınav YDT'dir, o da 20 Haziran 2027.
- Türkiye takvimine göre gün farkı yazılır. Sınav günü "Bugün", sonrasında "Yapıldı" yazar.

### Eşitleme ve internetsiz kullanım
- Uygulama bir kez internetle açılıp giriş yapıldıktan sonra internetsiz açılır; başlatma, durdurma, düzeltme, silme çalışır. Kayıtlar cihazda bekler, internet gelince gönderilir.
- Cihaz ağa bağlı ama internet çalışmıyorsa da uygulama birkaç saniye içinde açılır.
- Hesap açma, giriş ve davet kodu internet ister.
- Ekranda durum yazar: "Eşitlendi", "Eşitleniyor" ya da "İnternet yok, kayıtlar bu cihazda".
- Bir cihaz eski kalmış bir ekrandan aynı kaydı değiştirirse, sunucuya önce ulaşan geçerli olur; sonraki, doğru kaydın üzerine yazamaz.
- Sunucu bir değişikliği kabul etmezse kullanıcıya dersi ve saatleriyle birlikte gösterilir. Uygulama arada kapanıp açılmış olsa da gösterilir.
- Gönderilmemiş kayıt varken çıkış yapılmak istenirse uyarılır. Çıkış, cihazda bekleyen kaydı silmez; aynı hesapla yeniden girilince gönderilir.

### Görünüm
- İki renk vardır: **Ahududu** (açık) ve **Çam** (koyu). İlk açılışta Ahududu gelir. Ayrıntısı 4. parçadadır.
- Telefon ve tablette rahat okunur, büyük düğmeler. Yazı tipi uygulamanın içindedir, internetsiz de gelir.
- Ana ekrana eklenince tam ekran açılır.

## 3. Parçalar

### Ekran düzeni
- En üstte yan yana üç sekme: solda "Denemelerim", ortada "Kronometre", sağda "Haftalık Programım".
- Uygulama açılınca "Kronometre" gelir. İlk sürümdeki ana ekran olduğu gibi bu sekmededir.
- Sekmeye basınca o sayfa açılır, hangi sekmede olunduğu belli olur. Sekme değişince kronometre durmaz, yarım kalmış yazı silinmez.
- Üç sekme telefonda tek satıra sığar, iPhone'da üstteki çentiğin altında kalmaz.
- Başka menü yoktur. Ayarlar ve çıkış köşedeki simgededir: renk, e-posta, alan ve "Hesaptan çık".
- Eşitleme durumu sayfanın en altında yazar. İnternet yokken en üste çıkar.

### 1. PARÇA: ÜÇ SEKME VE DENEMELERİM
**Sayfa düzeni**, yukarıdan aşağıya:
0. **Üst kart:** son TYT denemesinin toplam neti, tarihi ve bir önceki TYT denemesinden farkı; altında "Deneme ekle" ve "İçe aktar". Yalnızca bütün dersleri girilmiş denemelere bakılır. Böyle TYT denemesi yoksa ikinci sınava (AYT ya da YDT) bakılır, o da yoksa sayı yazmaz.
1. **Genel net grafiği:** denemelerin toplam neti, tarih sırasıyla. TYT, AYT ve branş ayrı grafiktedir.
   - TYT toplamına Sosyal her zaman girer; "Sosyal hariç" net hiçbir yerde gösterilmez (kullanıcının kararı).
   - Bir dersi (Sosyal da olabilir) hiç girilmemiş TYT ya da AYT denemesi grafiğe konmaz, çünkü toplamı olduğundan düşük görünür. Grafiğin altında kaç denemenin bu yüzden konmadığı yazar.
   - Branşta her dersin grafiği ayrıdır; hangi dersin görüneceği seçilir.
2. **Ders grafikleri:** her dersin bütün denemelerdeki neti ayrı grafiktedir. TYT ile AYT ayrı bakılır. Branş denemeleri de girer, noktası farklı görünür. Net yerine yüzde olarak da görülebilir. Her ders küçük bir karedir: son değeri ve gidişinin çizgisi görünür; kareye dokununca grafiğin tamamı açılır.
3. **Deneme listesi:** tarih, ad, toplam net. Denemeye basınca kendi sayfası açılır. Listenin üstündeki "Seç" düğmesiyle birden çok deneme silinir.

**Denemenin kendi sayfası:** ders ders doğru-yanlış-boş grafiği, ders ders net grafiği, ders ders başarı yüzdesi grafiği (net / soru sayısı), altında bütün sayılar tablo hâlinde. Buradan düzeltilir ve silinir; "Sil" düğmesi en üstte, adın ve netin yanındadır, sayfa kaydırılmadan görünür. Telefonun geri hareketi listeye döndürür; formda yazılmış bir şey varsa önce sorar. Başka sekmedeyken geri hareketi yarım formu silmez, forma döndürür.

**Deneme silme**
- Elle eklenen de içe aktarılan da silinir: kendi sayfasından tek tek ya da listeden topluca.
- Listede "Seç"e basınca denemelerin yanında kutucuk, üstte "Tümünü seç" çıkar. O sırada denemeye basmak sayfasını açmaz, işaretler. İşaretliler tek seferde silinir.
- Silmeden önce kaç denemenin silineceği adları, tarihleri ve netleriyle gösterilip sorulur. Vazgeçilirse hiçbir şey silinmez, işaretler durur.
- Silinen deneme listeden, bütün grafiklerden, hesaptan ve öbür cihazlardan gider. Sonra yeniden eklenebilir, içe aktarılabilir. Kronometre kayıtlarına dokunulmaz.
- Soru ekrandayken başka cihazda değişen deneme silinmez, kullanıcıya bildirilir; işaretli öbür denemeler silinir.

**Deneme ekleme**
- Tür: TYT, AYT, TYT Branş, AYT Branş. Ayrıca tarih, ad, süre (dakika), not. Süre ve not boş olabilir.
- Doğru ve yanlış yazılır, boşu uygulama bulur. Net = doğru − yanlış / 4. Net eksi çıkabilir. Girilmeyen ders 0 sayılmaz.
- Alt dallar isteğe bağlıdır. Bir ders girilmemiş ama bütün alt dalları girilmişse dersin sonucu alt dalların toplamıdır.
- TYT ve AYT'de soru sayıları sabittir. Branşta aynı sayılar hazır gelir ama değiştirilebilir.

| Tür | Dersler | Alt dallar |
|---|---|---|
| TYT (herkes) | Türkçe 40, Sosyal 20, Matematik 40, Fen 20 | Temel Matematik 30, Geometri 10, Fizik 7, Kimya 7, Biyoloji 6 |
| AYT sayısal | Matematik 40, Fen 40 | Temel Matematik 30, Geometri 10, Fizik 14, Kimya 13, Biyoloji 13 |
| AYT eşit ağırlık | Matematik 40, Edebiyat-Sosyal 1 40 | Temel Matematik 30, Geometri 10 |
| AYT sözel | Edebiyat-Sosyal 1 40, Sosyal 2 40 | — |
| YDT dil (AYT yerine) | Yabancı Dil 80 | — |

- Alt dal sayıları ders sayılarıyla çelişiyorsa (örneğin Geometri yanlışı Matematik yanlışından fazla) uyarı yazılır, kaydetmek engellenmez.
- Tür değişince o türde olmayan derslerin yazılmış sayıları kaydedilmez; hangileri olduğu formda yazar.
- Aynı deneme (aynı tür, tarih ve ad) ikinci kez eklenmez. Adda büyük/küçük harf ve fazla boşluk fark etmez. İki cihaz internetsizken aynı denemeyi eklemişse ikisi de kalır, listede "aynısı var" yazar; hiçbiri kendiliğinden silinmez.

**İçe aktar:** aşağıdaki biçimde metin yapıştırılır. Uygulama önce listeyi gösterir, onaylanınca kaydeder. Sayılar sırayla doğru, yanlış, boş. `sure`, `not`, `alt` ve `Sosyal` olmayabilir.
```
{"denemeler":[{"tarih":"2026-01-10","ad":"Örnek","sinav":"TYT","sure":165,"dersler":{"Türkçe":[30,6,4],"Matematik":[20,4,16],"Fen":[10,4,6]},"alt":{"Geometri":[4,1,5]}}]}
```
- Toplamı soru sayısını tutmayan ya da başka hatası olan deneme nedeniyle birlikte kırmızı görünür ve kaydedilmez; ötekiler kaydedilebilir. Branşta soru sayısı serbesttir, toplam denetlenmez.
- Tanınmayan bir bilgi (örneğin `sure` yerine `süre`) sessizce atılmaz, listede uyarı yazar.
- Zaten var olan deneme "zaten var" diye görünür ve atlanır. Yapıştırılan metnin içindeki tekrar da atlanır.
- İçe aktarma internet ister: internetsiz cihaz hangi denemelerin zaten var olduğunu bilemez. Tek tek ekleme internetsiz de çalışır.

### 2. PARÇA: HAFTALIK PROGRAMIM
Haftalık program kodun içine yazılmaz, hesapta duran bir yazıdır. Kullanıcı her hafta programı koda dokunmadan, uygulamanın içinden değiştirir.

Sayfanın üstünde "Günlük Hedeflerim", altında "Haftalık Program" vardır.

**Günlük Hedeflerim**
- Açılışta bugünün görevleri görünür. Üstteki gün şeridinde başka güne dokununca o günün görevleri görünür (ayrıntısı 4. parçada).
- Günün görevleri öncelik sırasıyla, kutusu işaretlenebilir. "Yetişirse" olanlar altta ayrı, okulda yapılacaklar "Okulda" başlığındadır.
- Görevin yanında başlat düğmesi: var olan kronometre o görev için çalışır, durunca dakikayı göreve kendisi yazar ve çözülen soru sayısını sorar. İkinci kez çalışılırsa üstüne eklenir.
- Kronometreden görevin dakikasına yalnızca görevin kendi başlat düğmesiyle yapılan çalışma yazılır. Kronometre sekmesinden başlatılan çalışma, dersi aynı olsa da hiçbir görevin dakikasına yazılmaz. Kayıt listesi ortaktır: ikisi de Kronometre sekmesindeki kayıtlarda ve gün toplamında görünür (kullanıcının kararı).
- Dakika ve soru elle düzeltilebilir. Programda olmayan iş "Ekstra" olarak eklenebilir. Görevin yanındaki üç noktaya basınca açılan pencerede dakika ve soru düzeltilir, yapılmayan iş yarına taşınır, biten iş yeniden başlatılır.
- İki haftada birden olan Cumartesi'de saat 12.00'ye kadar biten haftanın, sonra yeni haftanın görevleri görünür (kullanıcının kararı).
- Görevin dakikası, göreve bağlı kronometre kayıtlarının toplamıdır; kronometre kaydı düzeltilir ya da silinirse görevin dakikası da değişir. Elle düzeltme toplamı değiştirir, sonraki çalışma onun üstüne eklenir. Çalışma, görevin yazılı olduğu güne değil yapıldığı güne sayılır (kullanıcının kararı): kronometre başladığı güne, elle eklenen dakika ve soru yazıldığı güne girer. Bugün o haftanın içinde değilse görevin kendi gününe girer; hangi güne yazılacağı pencerede görünür. 3 saati geçen kayıt, onaylanınca göreve yazılır.
- Yarına taşınan görevin dakikası ve sorusu çalışıldığı günde kalır, görevin yanında toplamı görünür. Yarın öbür haftadaysa görev orada yeniden açılır; emek verilmişse eski haftada emeğiyle "Ekstra" olarak kalır, planı yeni haftaya geçer (yoksa aynı iş iki haftanın planında birden sayılırdı) ve ikinci kez taşınamaz. Yarının haftası henüz yoksa taşınamaz, nedeni yazar.
- Programı değiştirmek ve görevden kronometre başlatmak için sayfa o cihazda bir kez internetle açılmış olmalıdır. Sonra hepsi internetsiz de çalışır.

**Haftalık Program**
- Başlangıç ve bitiş günü yazıdan gelir. Hafta Cumartesi öğlen başlar, sonraki Cumartesi öğlen biter. Aynı Cumartesi iki haftada birden olabilir.
- Görev bilgileri: ad, ders, gün, sıra, tür (Hedef, Yetişirse, Ekstra), yer (Ev, Okul), tahmini dakika, gerçek dakika, hedef soru, çözülen soru, yapıldı, not.
- Konu hedefleri işaretlenebilir listedir. "Kurallar" ve "Kaynaklar" yazıları da görünür.
- Eski haftalar silinmez, açılıp bakılabilir.

**"Programı düzenle" düğmesi:** o haftanın programı tek bir yazı kutusunda düz yazı olarak açılır. Değiştirip "Kaydet" deyince günler, görevler ve grafikler kendiliğinden yenilenir.
- Yazının tamamı silinip yeni hafta yapıştırılabilir. Tarihler farklıysa yeni hafta açılır, eski hafta grafikleriyle arşivde kalır.
- Yalnızca bir günün paragrafı ya da tek satır değiştirilebilir. Aynı gündeki aynı adlı görevin işareti, dakikası ve sorusu silinmez.
- Kutuda HAFTA satırı yoksa yalnızca yazılan günler değişir, öbür günler kalır.
- Kutuda HAFTA satırı varsa yazı haftanın tamamıdır: yazılmayan gün programdan çıkar, özet bunu söyler.
- Yazıdan çıkarılan görev işaretlenmiş ya da çalışılmışsa "Ekstra" olarak o günde kalır; dokunulmamışsa silinir (kullanıcının kararı). Çıkarılan konu hedefi işaretiyle birlikte silinir. Hangilerinin silineceği ve kalacağı özette adıyla yazar.
- Kaydetmeden önce özet gösterilir: kaç gün, kaç görev, toplam saat, toplam soru; ayrıca eklenecek, değişecek, silinecek görevler.
- Yazıda hata varsa hiçbir şey değişmez, hatalı satır gösterilir.
- Kutu açıkken program başka cihazda değişirse yalnızca kullanıcının dokunduğu satırlar uygulanır, öbür değişiklik geri alınmaz. İkisi de aynı satırı değiştirmişse özet bunu söyler. Hafta o arada başka cihazda silindiyse yazının tamamı yeni hafta olur. Sunucu kaydı kabul etmezse yazı kaybolmaz, yeniden açılabilir.
- Yarım kalan yazı sekme değişince silinmez; geri dönerken ve hesaptan çıkarken sorulur.
- "Bu haftayı sil" düğmesi vardır, silmeden önce sorar. Haftanın programı ve işaretleri silinir, kronometre kayıtları kalır. İnternet ister; o haftanın bir görevi için kronometre çalışıyorsa ya da onay bekliyorsa silinmez. Silinen hafta aynı tarihlerle yeniden açılırsa eski kronometre kayıtları "Ekstra" olarak görünür. Uygulama silmenin tam ortasında kapanırsa hafta yine silinir, ama işaretleri hesapta kalabilir; aynı tarihli hafta yeniden açılırsa onlar da "Ekstra" görünür.

**Yazının biçimi** hep aynıdır. Satırdaki sıra: sıra | ders | görev | tahmini dakika | hedef soru | tür | yer | not. Soru yoksa "-" yazılır, not olmayabilir. Sırası 0 olan iş okulda yapılır. Ekstra işin tahmini dakikası "-" olabilir. Ders 40, görev 200, not 500 harfi geçemez. Uydurma örnek:
```
HAFTA: 02.01.2027 - 09.01.2027

GÜN: 02.01.2027 Cumartesi | en az 2 saat
1 | TYT Matematik | Örnek test | 45 dk | 25 soru | Hedef | Ev
2 | Kimya | Örnek konu tekrarı | 60 dk | - | Hedef | Ev | akşam
3 | TYT Matematik | Ek test | 25 dk | - | Yetişirse | Ev

GÜN: 04.01.2027 Pazartesi | en az 3 saat
0 | Geometri | Örnek sayfalar | 60 dk | - | Hedef | Okul

KONU HEDEFLERİ
- Örnek konu bitecek

KURALLAR
- Örnek kural

KAYNAKLAR
- Örnek kitap
```

**İki düğme daha**
- "Tarifi kopyala": bu biçimi örneğiyle anlatan metni kopyalar. Kullanıcı programı başka bir Claude sohbetinde hazırlatır, bunu oraya yapıştırır.
- "Haftayı Claude'a gönder": haftanın sonucunu düz yazı olarak kopyalar.
- Tarayıcı kendiliğinden kopyalamaya izin vermezse yazı, elle kopyalanacak bir kutuda gösterilir.

### 3. PARÇA: PROGRAMIN GRAFİKLERİ
Kullanıcının Notion'da kullandığı grafik ve tabloların aynısı "Haftalık Programım" sayfasında olur:
- **Hafta grafiği:** her gün yan yana iki sütun, "Görev %" ve "Saat %". En sonda bütün haftanın sütunları. Hedef çizgisi %85'te durur, değiştirilebilir (%1–200, bütün cihazlarda aynıdır). Dokunulan günün sayıları grafiğin üstünde yazar. %200'ü aşan sütun orada kesilir, sayısı üstüne yazılır.
- **Skor tablosu:** gün, hedef saat, çalışılan saat, Görev %, Saat %, çözülen / hedef soru (örnek: 45 / 60), durum (Tamam, Eksik, Bugün ya da —). En altta haftanın toplamı. Bağlı olmayan çalışmanın toplamı tablonun altında ayrıca yazar.
- **Yol haritası:** uzun işler için adım listesi (adım, grup, bitiş tarihi, bitti, not) ve yüzde kaçının bittiği.
  - Haftalardan bağımsızdır, hafta değişince ya da silinince durur. Birkaç adım birlikte eklenebilir: her satır bir adım olur (bir seferde en çok 100); grup, tarih ve not hepsine yazılır.
  - Adımlar grup grup görünür, her grubun da yüzdesi yazar. Grup içinde önce bitiş tarihine, sonra ekleniş sırasına bakılır. Biten grup kapalı gelir.
  - Adım düzeltilir; silmeden ve yarım kalan yazıyı kapatmadan önce sorulur. Hepsi internetsiz de çalışır.
  - Aynı adımı iki cihaz değiştirirse ikincinin yazdığı, şu an kayıtlı olanla birlikte gösterilir. "Değişikliğimi yeniden uygula" yalnızca o cihazda dokunulan bilgileri değiştirir, öbür cihazın yazdığı not ya da işaret kalır.
- **Haftaları karşılaştıran grafik:** toplam saat ve Görev %, iki ayrı grafik (ölçekleri farklıdır). Başlamış son 8 hafta gelir, daha eskiler istenince açılır.

Hesaplar:
- Günün planı = "Hedef" görevlerin tahmini dakika toplamı.
- Görev % = yapılan işlerin tahmini dakikası / günün planı. Saat % = çalışılan gerçek dakika / günün planı.
- "Yetişirse" ve "Ekstra" plana girmez ama yapılınca yüzdeyi 100'ün üstüne çıkarabilir. Ekstra işin tahmini süresi yoksa gerçek dakikası sayılır.
- Tablodaki "hedef saat" günün planıdır. Hedef soru yalnızca "Hedef" görevlerden toplanır; çözülen soruya hepsi girer.
- Gün bitince "en az" saatinin altında kalındıysa o gün kırmızı olur ve "Eksik" yazar. Tutulduysa gün bitmeden de "Tamam" yazar.
- Haftanın ilk ve son günü (öbür haftalarla ortak Cumartesiler), yazıda yoksa ve içinde çalışma da yoksa görünmez.
- Çalışılan saat = görevlerin gerçek dakikası + göreve bağlanmadan tutulan kronometre kayıtları. Bağlı olmayan kayıt Saat %'ye girer, Görev %'ye girmez.
- Görevden başlatılan çalışma görevin gerçek dakikasıdır; kronometre kaydı ayrıca sayılmaz. Bunun için kayıt hangi görevden başlatıldığını saklar.
- **Emek yapıldığı güne girer**, görevin programda yazılı olduğu güne değil. Kronometreyle tutulan dakika ve soru kaydın başladığı güne, elle eklenen dakika ve soru yazıldığı güne girer. "Yapıldı" işareti görevin en son çalışıldığı güne girer; görevin hiç dakikası yoksa kutunun işaretlendiği güne. Görevin planı (tahmini dakika, hedef soru) programda yazılı olduğu günde kalır; örneğin Pazartesi'nin görevi Salı yapılırsa Pazartesi eksik görünür, Salı 100'ün üstüne çıkabilir. "Yarına taşı" ile taşınan görevin planı da yarına geçer.
- Elle azaltılan dakika ve soru, emeğin bulunduğu en son günden başlayarak düşülür; hiçbir gün sıfırın altına inmez. Göreve bağlı kronometre kaydı listeden düzeltilir ya da silinirse görevin o günkü dakikası da değişir.
- Haftanın günlerinin dışına düşen emek ya da işaret (örneğin hafta bittikten sonra konan işaret) görevin kendi gününe girer. Günlerin toplamı her zaman haftanın toplamıdır.
- Bağlı olduğu hafta silinmiş kayıt, bağlı olmayan kayıt sayılır: hafta başka tarihle yeniden açılınca çalışılan saat kaybolmaz.
- Bağlı olmayan kayıt da başladığı güne girer. İki haftada birden olan Cumartesi'de 12.00'den önce başlayan biten haftaya, sonra başlayan yeni haftaya girer. Göreve bağlı emek ve işaret o gün saate bakılmadan görevin kendi haftasına girer.
- Onay bekleyen kayıt, onaylanana kadar hiçbir hesaba girmez.
- Planı olmayan (hiç "Hedef" görevi olmayan) günde yüzde yerine "—" yazar, grafikte sütunu boş kalır. O gün yapılan çalışma "Ekstra" diye çalışılan saate girer. Bu yalnızca görünen addır: görevin türü değişmez, bağlı olmayan kayıt yine Görev %'ye girmez.
- Haftanın yüzdesi = haftanın toplamı / haftanın plan toplamı. Planı olmayan günde çalışılan saat ve yapılan iş de haftanın toplamına girer. Haftada hiç "Hedef" yoksa haftada da "—" yazar.

### 4. PARÇA: YENİ GÖRÜNÜM, TABLO VE AY GRAFİĞİ

**Görünüm**
- Renkler, yazı tipi, ölçüler ve düzen kullanıcının onayladığı çizimden alınır. Çizimdeki sayılar ve görevler uydurmadır, uygulamaya konmaz. Eski görünüm kalkar.
- Çizimde olmayan her şey (giriş, formlar, pencereler, uyarılar, boş sayfalar) aynı tarzda çizilir; hiçbir özellik kaldırılmaz.
- Yazı tipi Sofia Sans ve Sofia Sans Condensed'dir. Dosyaları siteyle birlikte gelir, başka siteden yüklenmez.
- Telefonda tek sütun, tablette iki sütundur. Hiçbir sayfa yana kaymaz (skor tablosu gibi geniş tablolar kendi kutusunun içinde kayar).
- Kronometre çalışırken kalan günün yerini büyük sayaç alır; durunca kalan gün geri gelir.

**Renk seçimi**
- Ayarlar'daki "Renk" bölümünde iki küçük örnek vardır. Dokununca hemen değişir.
- Yalnızca o cihazda saklanır; hesaba yazılmaz, öbür cihazlar etkilenmez. Hesaptan çıkınca da kalır.
- Renk değişince sayfa yenilenmez: kronometre durmaz, yarım kalan yazı silinmez.
- Uygulama açılırken öbür renk bir an bile görünmez. Tarayıcı saklamaya izin vermezse seçim yalnızca o açılışta geçerlidir.

**Haftalık sayfanın düzeni**, yukarıdan aşağıya:
1. **Seçili gün:** günün tarihi, "Hedef" işlerinin kaçının bittiği (o gün hiç "Hedef" yoksa bütün işler sayılır) ve açık haftanın gün şeridi.
   - Sayfa açılınca bu hafta ve bugün seçilidir. Güne dokununca "Günlük Hedeflerim" o günün işlerini gösterir.
   - Kutu işaretleme ve düzeltme her günde çalışır. Başlat, "Ekstra iş ekle" ve yarına taşıma yalnızca bugündedir.
   - Bugün hiçbir haftada değilse bugünün tarihi görünür ve "Bugün için program yok." yazar; şeritten yine gün seçilebilir.
   - Tarih değişince (gece yarısı) sayfa yeniden bugüne döner. Açık haftada olmayan seçili gün geçerli sayılmaz.
   - Açık bir pencere (silme, düzeltme) hangi hafta ya da görev için açıldıysa onun kalır; tarih ya da açık hafta değişince başka haftaya geçmez.
   - "Yarına taşı" yalnızca görevin kendisi bu haftanın bugününde yazılıysa görünür.
2. **Günlük Hedeflerim:** seçili günün işleri, sağ üstte o gün çalışılan süre ve "en az" süresi.
3. **Haftalık Program:** haftanın tarihi ve yüzdesi, "Programı düzenle" ve tablo. Tarihe dokununca başka hafta seçilir; seçilen haftanın şeridi, işleri, tablosu ve kapalı satırları birlikte değişir.
4. **Ay grafiği** ve **Bu ay ders ders**.
5. **Kapalı satırlar:** Görev ve saat grafiği, Skor tablosu, Konu hedefleri, Kurallar ve kaynaklar, Yol Haritası, Haftaları karşılaştır. Dokununca açılır, yeniden dokununca kapanır. Satırın sağında kısa bilgisi yazar (hedef çizgisi, eksik gün sayısı, biten konu, biten adım).
6. "Tarifi kopyala", "Haftayı Claude'a gönder", "Bu haftayı sil".

Uyarılar, kabul edilmeyen değişiklikler ve ulaşılamayan bölümlerin açıklaması kapalı satırda kalmaz, sayfanın en üstünde görünür.

**Tablo**
- Var olan görevlerden ve işaretlerden hesaplanır. Yeni kayıt türü yoktur, hiçbir sayı saklanmaz, Firebase kuralı değişmez.
- Satırlar ders, sütunlar gündür. Ders adının başındaki TYT, AYT, YDT atılır: "TYT Matematik", "AYT Matematik" ve "Matematik" aynı satırdır. Büyük/küçük harf fark etmez. Önce Paragraf, Matematik, Geometri, Fizik, Kimya, Biyoloji ve Türkçe, sonra seçim listesindeki öbür dersler, en sonda listede olmayanlar durur.
- Bir kutu, o gün için yazılmış o dersin "Hedef" görevlerine bakar: hepsi işaretliyse dolar, biri bile değilse boş kalır, o gün hiç "Hedef"i yoksa nokta olur. İşin hangi gün bitirildiği fark etmez: Pazartesi'nin işi Salı işaretlenirse Pazartesi'nin kutusu dolar.
- "Yetişirse" ve "Ekstra" kutuya girmez. Dönemde hiç "Hedef"i olmayan dersin satırı yoktur.
- Kutuya elle dokunulmaz.
- En altta günün yüzdesi yazar. Gelecek günde ve planı olmayan günde "–" yazar.

**Yüzdeler**
- Günün ve haftanın yüzdesi 3. parçadaki Görev %'dir; emek ve işaret yine yapıldığı güne girer. Bu yüzden bir günün bütün kutuları doluyken yüzdesi 100'den az olabilir (iş ertesi gün bitirildiyse).
- Bitmemiş haftada ve ayda yalnızca bugüne kadarki plan (bugün dahil) ve bugüne kadar yapılan iş sayılır.
- Skor tablosu ile hafta grafiğinin "Hafta" sayısı bütün haftanın planına göredir, 3. parçadaki gibi kalır. Hafta sürerken iki sayı farklı olabileceği için tablonun altında bu yazar.
- Ay, ayın günlerinin toplamıdır. İki haftada birden olan Cumartesi'de iki haftanın o güne yazılmış işleri birlikte sayılır; hiçbir iş iki kez sayılmaz.
- Haftalar iç içe geçmişse (tarih değiştirilip yeniden kaydedilmiş program) ortak günlerde yalnızca "Bu hafta" kuralının seçeceği hafta sayılır: en geç başlayan, aynı gün başlayanlardan en geç biten. Biten haftanın son günü, başlayan haftanın ilk günüyse bu gerçek ortak Cumartesi'dir ve ikisi birlikte sayılır.

**Ay grafiği**
- Her günün yüzdesi çizgiyle, her haftanın yüzdesi kalın yatay çizgiyle görünür. Haftanın yüzdesi, hafta iki aya yayılsa da bütün haftanındır; Haftalık Program'da yazanla aynıdır.
- 100'ü aşan gün ve hafta çizgide 100'de kesilir, yazan sayı kesilmez. Planı olmayan günde ve gelecek günlerde çizgi yoktur, iki gün onun üstünden birleştirilmez.
- Ortak gün grafikte tek haftanın çizgisindedir: ortak Cumartesi başlayan haftanın çizgisine çizilir.
- Yanındaki halkada ayın yüzdesi, plan saati ve biten saati yazar.
- Oklarla eski aylara gidilir. İlk haftanın ayından öncesine ve içinde bulunulan aydan sonrasına gidilmez.
- Ayın eski haftaları ekran o bölüme yaklaşınca okunur; her açılışta okunsa Firebase'in günlük sınırı dolabilirdi. Hepsi gelmeden sayı yazılmaz. Haftalardan biri yalnızca cihazdaki kopyasından geldiyse (internet yok ya da ağ internete çıkamıyor) eksik görünebileceği yazar. Ayın hiç haftası yoksa aynı şey haftaların listesi için geçerlidir.

**Bu ay ders ders**
- Biten: dolan kutu sayısı / bugüne kadarki kutu sayısı. Yüzde ikisinin oranıdır.
- Üst üste: dersin o ayki en uzun kesintisiz dizisi. Yalnızca dersin programda olduğu günler sayılır; ders programda olmayan gün diziyi bozmaz. Henüz bitmemiş bugün diziyi bozmaz.

**Telefon ve tablet:** telefonda tablo seçili haftayı gösterir. Tablette "Hafta" ya da "Ay" seçilir; Ay, grafikte açık olan aydır. Geniş tablette ay tablosunun sağında Biten, Yüzde ve Üst üste de vardır, o zaman ayrı "Bu ay ders ders" bölümü görünmez.

### Her parçada kurallar
- Depo herkese açıktır. Kullanıcının gerçek netleri ve programı koda, testlere ya da bu dosyaya yazılmaz; testlerde uydurma veri kullanılır. Veriler yalnızca kullanıcının hesabında durur.
- Telefonda ve tablette rahat kullanılır, internet yokken de açılır, iki renkte de okunur.
- Kodlamadan önce plan `karsi-gorus` ajanına sorgulatılır. Bitince testler çalıştırılır, `denetci` ajanına incelettirilir, haklı bulgular düzeltilir.
- Site `docs/` klasörüne derlenir, pull request açılır, bağlantısı verilir. Firebase kuralı değişecekse metni verilir. Telefonda neyin deneneceği en fazla beş maddede yazılır.

## 4. Olmayanlar
Pomodoro, duraklatma, kronometre için elle kayıt ekleme, bildirim, arkadaş sıralaması, alan değiştirme, ziyaretçi istatistiği (Google Analytics).

## 5. Teknik
- TypeScript, React, Vite. Firebase Authentication (e-posta/parola) ve Firestore; kalıcı çevrimdışı önbellek açık, çoklu sekme destekli.
- Site `docs/` klasörüne derlenir; GitHub Pages `main` dalının `/docs` klasöründen yayınlar. Adres yolu `/yks-takip/`. Dosya yolları görelidir; depo adının büyük/küçük harfi siteyi bozmaz.
- Service worker bütün site dosyalarını önbelleğe alır. Yeni sürüm arka planda iner, uygulama bir sonraki açılışta yenilenir; açık ekran zorla yenilenmez.

### Veri
```
kullanicilar/{uid}                { alan, davetKodu, olusturma }     bir kez oluşturulur
kullanicilar/{uid}/oturumlar/{id} { dersId, baslangic, bitis, durum, surum, onceki, gorev?, soru? }
kullanicilar/{uid}/denemeler/{id} { tur, tarih, ad, sure, not, sonuclar, durum, surum, onceki }
kullanicilar/{uid}/haftalar/{id}  { baslangic, bitis, gunler, gorevler, konular, kurallar, kaynaklar, durum, surum, onceki }
kullanicilar/{uid}/ilerleme/{id}  { hafta, tur, gun, sira, ders, ad, yer, tahmini, hedefSoru, not, yapildi, yapildigiGun, elle, durum, surum, onceki }
kullanicilar/{uid}/adimlar/{id}   { ad, grup, bitis, bitti, not, sira, durum, surum, onceki }
kullanicilar/{uid}/ayarlar/grafik { hedef }
```
- `durum`: `acik` (kronometre çalışıyor, `bitis` boş), `onay` (süre onayı bekliyor), `tamam`, `siliniyor` (silmeden hemen önceki işaret).
- `denemeler`: `tur` `tyt`, `ayt`, `tyt-brans`, `ayt-brans`; `tarih` `YYYY-AA-GG`; `sonuclar` ders kimliğinden `{ d, y, b }` sayılarına. Net ve yüzde saklanmaz, hep bu sayılardan hesaplanır. Girilmeyen ders `sonuclar` içinde yer almaz. `durum` `tamam` ya da `siliniyor`.
- Damga (`surum`/`onceki`), iki adımlı silme ve cihazdaki günlük kuralları denemeler için de aynen geçerlidir. Kabul edilmeyen deneme değişikliği sayılarıyla saklanır; kullanıcı formu bu sayılarla yeniden açabilir.
- Denemeler okunamıyorsa (yeni kural metni yayınlanmamışsa) ekleme ve içe aktarma kapalıdır, nedeni yazılır; Kronometre sekmesi etkilenmez. O sırada internetsiz eklenmiş deneme varsa bağlanınca kabul edilmeyen değişiklik olarak gösterilir; bir kaydın denetlenememesi ötekilerin denetimini durdurmaz.
- `haftalar`: haftanın planı tek belgededir, kimliği `baslangic_bitis`. "Programı düzenle" yazısı saklanmaz, bu belgeden üretilir. `gunler` günün "en az" dakikası, `gorevler` ve `konular` kimlikten bilgilerine eşlemedir.
- `ilerleme`: bir görevin (`tur` `gorev`) ya da konu hedefinin (`tur` `konu`) işareti ve elle düzeltmesi. Kimliği görevinkiyle aynıdır, ilk işarette oluşur. `yapildigiGun` kutunun işaretlendiği gündür (`YYYY-AA-GG`), işaretli değilse boştur. Planda olmayan görevin `ilerleme` belgesi ya da bağlı kronometre kaydı varsa görev "Ekstra" görünür; emek hiçbir zaman gizlenmez.
- `oturumlar` içindeki `gorev` (`haftaId/gorevId`) ve `soru` yalnızca görevden başlatılan kayıtta vardır. Görevin gerçek dakikası ve çözülen sorusu saklanmaz: bağlı kayıtların toplamı + `elle` (`{ gün: { dk, soru } }`, elle düzeltmenin farkı). Bağlı kayıt silinir ya da kısalırsa eksi düzeltme kalan kayıt kadar kısalır, sonraki çalışmadan düşülmez; bu, kaydın değişikliğiyle tek seferde gönderilir.
- Damga, iki adımlı silme ve cihazdaki günlük kuralları `haftalar` ve `ilerleme` için de geçerlidir. Plan ile ona bağlı işaret silmeleri tek seferde gönderilir: plan reddedilirse işaretler de silinmez. Reddedilen her program yazısı, kutu açıldığındaki haliyle birlikte ayrı ayrı saklanır; art arda yapılmış değişikliklerden hiçbiri atlanmaz.
- Yeni kural metni yayınlanmamışsa program eklenemez ve görevden kronometre başlatılamaz, nedeni yazılır; Kronometre sekmesi etkilenmez.
- `adimlar`: yol haritasının adımları. `bitis` `YYYY-AA-GG` ya da boş, `sira` ekleniş sırası, `durum` `tamam` ya da `siliniyor`. Damga, iki adımlı silme ve cihazdaki günlük kuralları burada da geçerlidir; reddedilen değişiklik, hangi bilgilere dokunulduğu bilinsin diye önceki haliyle birlikte saklanır.
- `ayarlar/grafik`: hedef çizgisinin yüzdesi. Kayıt değil tercihtir: damgasızdır, son yazılan geçerlidir.
- Grafiklerin sayıları hiç saklanmaz; hep plan, işaretler ve kronometre kayıtlarından hesaplanır.
- 3. parçanın kural metni yayınlanmamışsa yalnızca yol haritası ve hedef çizgisini değiştirme kapalıdır, nedeni yazılır; program, grafikler ve Kronometre sekmesi etkilenmez.
- Başlat yeni bir `acik` belge yazar; Durdur **aynı belgeyi** günceller. Kayıt bir belgeden öbürüne taşınmaz; arada kaybolamaz.
- `surum`: her yazmada yeni, benzersiz bir damga. `onceki`: değişikliğin dayandığı damga. Kural, `onceki` sunucudaki `surum` ile aynı değilse yazmayı reddeder; bayat ekran, art arda birkaç değişiklik yapsa bile doğru kaydı ezemez.
- Silme iki sıralı yazmadır: önce `siliniyor` işareti (aynı damga kuralıyla), sonra belgenin silinmesi. Kural, işaretsiz kaydı sildirmez. Uygulama ikisinin arasında kapanırsa silme, sonraki açılışta tamamlanır.
- Bağlantı koptuğu için yinelenen aynı yazma reddedilmez.
- Kural `bitis >= baslangic` koşulunu yalnızca `tamam` için arar; saati yanlış cihazın `onay` kaydı reddedilmez.
- Gönderilmeyi bekleyen her değişiklik cihazda ayrıca bir günlüğe (localStorage) yazılır, sunucu onaylayınca silinir. Uygulama yeniden açılınca günlükte kalanlar sunucudaki kayıtla karşılaştırılır, tutmayan kullanıcıya gösterilir. Açıkken gelen ret de aynı yoldan denetlenir. Birbirinin üstüne yapılan değişikliklerin yalnız sonuncusu gösterilir; reddedilenin üstüne kurulmamış yeni bir değişiklik eskisinin uyarısını yok etmez.
- Ekran yalnızca Firestore dinleyicisinden beslenir: kronometre ekranda göründüyse kayıt cihaza yazılmıştır.
- Profil oluşturma çevrimiçi işlemle (transaction) yapılır; davet kodunu sunucu kuralı denetler. Kod, Firebase'e yapıştırılan kural metnindeki `davetKodu()` işlevindedir; istemci okuyamaz. Depodaki metinde yer tutucu (`KODUN`) durur, kural onu kod olarak kabul etmez.
- Kurallar cihaz saatine bakmaz: saati yanlış bir cihazın bekleyen kaydı reddedilip kaybolmasın.

### Bilinen sınır
Firebase'de e-postayla hesap açma herkese açıktır; davet kodu hesabı değil, **veri yazmayı** engeller. Kodsuz açılan hesap boş kalır, hiçbir şey okuyamaz ve yazamaz.

## 6. Testler
- Birim: süre, 3 saat sınırı, gün farkı, gün gruplama, ders listeleri, program yazısını okuma ve yazma, yazı değişince görevlerin eşlenmesi, görevin dakikası, haftanın sonucu, grafiklerin hesapları, tablo ve ay hesapları (ortak Cumartesi, bitmemiş hafta ve ay, üst üste), yol haritasının grupları.
- Kurallar (Firestore emülatörü): başkasının kaydı okunamaz/yazılamaz, kodsuz yazılamaz, bozuk kayıt, bayat değişiklik ve bayat silme reddedilir, saati ters `onay` kaydı kabul edilir. Program, işaretler, yol haritası ve hedef çizgisi için de aynısı denenir.
- Uçtan uca (Chromium + emülatör): kayıt, kronometre, kapatıp açma, internetsiz kullanım, iki cihaz arası eşitleme, bayat ekrandan durdurma ve silme, internete çıkamayan ağda açılış, 3 saat onayı, düzeltme ve silme. Haftalık program: yapıştırma ve hatalı yazı, görevden kronometre, Ekstra, yarına taşıma, ortak Cumartesi, düzenleme, hafta silme, iki cihazda çakışma, yarım kalan yazı. Grafikler: skor tablosunun sayıları, bağlı olmayan çalışma, plansız ve eksik gün, ortak Cumartesi, hedef çizgisi, haftaları karşılaştırma. Yol haritası: ekleme, işaret, düzeltme, silme, internetsiz kullanım, iki cihazda çakışma. Görünüm: renk seçimi (kronometre çalışırken ve form yarımken, kapatıp açınca), gün şeridi, kapalı satırlar, tablo ve ay, eski ay, dar telefon ve tablet eni, yazı tipinin internetsiz gelmesi. Ayrıca eski kural metniyle açılış.
