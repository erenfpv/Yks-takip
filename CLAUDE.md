# YKS Takip

YKS çalışma takip uygulaması. Kullanıcı teknik bilgi sahibi değil: onunla sade Türkçe konuş, terim kullanma.

## Kurallar
- Ne yapılacağını `SPEC.md` belirler. Orada olmayan özelliği ekleme; gerekiyorsa önce kullanıcıya sor, sonra SPEC.md'yi güncelle.
- Parola, davet kodu, servis hesabı anahtarı depoya girmez. `src/firebase.ts` içindeki web ayarları gizli değildir.
- Veri kaybı en ağır hatadır. Kayıt sessizce silinmez, atılmaz, üzerine yazılmaz.
- Ekrandaki yazılar Türkçedir. Koddaki alan adları da Türkçedir (`baslangic`, `bitis`, `durum`).
- `docs/` ve `bildirim/worker.js` elle düzenlenmez; `npm run build` üretir ve commit edilir.
- `bildirim/worker.js` değişirse kullanıcı onu Cloudflare'e yeniden yapıştırmalıdır; bunu ona söyle. Kaynağı `worker/` klasörüdür ve `src/` içindeki hesapları kullanır.
- `firestore.rules` değişirse kullanıcı metni Firebase'e elle yapıştırmalıdır; bunu ona söyle. Depodaki metinde davet kodu yerine `KODUN` yazar: yapıştırınca kendi kodunu yeniden yazması gerektiğini her seferinde hatırlat.

## Komutlar
```bash
npm install
npm run dev          # geliştirme
npm run build        # tip denetimi + docs/ ve bildirim/worker.js derlemesi
npm test             # birim testleri
npm run test:rules   # Firestore kuralları (Java gerekir)
npm run test:e2e     # uçtan uca (Java ve Chromium gerekir)
npm run test:all     # hepsi
```

## Bitirmeden önce
1. `npm run test:all` ve `npm run build` geçmeli.
2. Plan değişikliğini `karsi-gorus`, kod değişikliğini `denetci` ajanına incelet; haklı bulguları düzelt.
