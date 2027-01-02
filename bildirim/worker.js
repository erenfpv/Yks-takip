/** Büyük/küçük harf ve fazla boşluk fark etmez. */
var adAnahtari = (ad) => ad.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
/** Cihazın takvimine göre bugün: YYYY-AA-GG */
function bugunTarihi(simdi = /* @__PURE__ */ new Date()) {
	const iki = (n) => String(n).padStart(2, "0");
	return `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}`;
}
// src/ek.ts
/** Sayının okunuşundaki son parça: 0–9 birler, sonra onluklar, yüz. */
function sonParca(n) {
	if (n % 10 !== 0) return n % 10;
	if (n % 100 !== 0) return n % 100;
	return n === 0 ? 0 : 100;
}
var IYELIK = {
	0: "ı",
	1: "i",
	2: "si",
	3: "ü",
	4: "ü",
	5: "i",
	6: "sı",
	7: "si",
	8: "i",
	9: "u",
	10: "u",
	20: "si",
	30: "u",
	40: "ı",
	50: "si",
	60: "ı",
	70: "i",
	80: "i",
	90: "ı",
	100: "ü"
};
/** 4 işin 2’si */
var iyelikli = (n) => `${n}’${IYELIK[sonParca(n)]}`;
// src/dersler.ts
var ALANLAR = [
	{
		id: "sayisal",
		ad: "Sayısal"
	},
	{
		id: "esit-agirlik",
		ad: "Eşit ağırlık"
	},
	{
		id: "sozel",
		ad: "Sözel"
	},
	{
		id: "dil",
		ad: "Dil"
	}
];
var TYT = [
	{
		id: "tyt-turkce",
		ad: "Türkçe"
	},
	{
		id: "tyt-paragraf",
		ad: "Paragraf"
	},
	{
		id: "tyt-matematik",
		ad: "Matematik"
	},
	{
		id: "tyt-geometri",
		ad: "Geometri"
	},
	{
		id: "tyt-fizik",
		ad: "Fizik"
	},
	{
		id: "tyt-kimya",
		ad: "Kimya"
	},
	{
		id: "tyt-biyoloji",
		ad: "Biyoloji"
	},
	{
		id: "tyt-tarih",
		ad: "Tarih"
	},
	{
		id: "tyt-cografya",
		ad: "Coğrafya"
	},
	{
		id: "tyt-felsefe",
		ad: "Felsefe"
	},
	{
		id: "tyt-din",
		ad: "Din Kültürü"
	},
	{
		id: "tyt-deneme",
		ad: "Deneme"
	}
];
var IKINCI = {
	sayisal: {
		ad: "AYT",
		dersler: [
			{
				id: "ayt-matematik",
				ad: "Matematik"
			},
			{
				id: "ayt-geometri",
				ad: "Geometri"
			},
			{
				id: "ayt-fizik",
				ad: "Fizik"
			},
			{
				id: "ayt-kimya",
				ad: "Kimya"
			},
			{
				id: "ayt-biyoloji",
				ad: "Biyoloji"
			},
			{
				id: "ayt-deneme",
				ad: "Deneme"
			}
		]
	},
	"esit-agirlik": {
		ad: "AYT",
		dersler: [
			{
				id: "ayt-matematik",
				ad: "Matematik"
			},
			{
				id: "ayt-geometri",
				ad: "Geometri"
			},
			{
				id: "ayt-edebiyat",
				ad: "Edebiyat"
			},
			{
				id: "ayt-tarih",
				ad: "Tarih"
			},
			{
				id: "ayt-cografya",
				ad: "Coğrafya"
			},
			{
				id: "ayt-deneme",
				ad: "Deneme"
			}
		]
	},
	sozel: {
		ad: "AYT",
		dersler: [
			{
				id: "ayt-edebiyat",
				ad: "Edebiyat"
			},
			{
				id: "ayt-tarih",
				ad: "Tarih"
			},
			{
				id: "ayt-cografya",
				ad: "Coğrafya"
			},
			{
				id: "ayt-felsefe-grubu",
				ad: "Felsefe Grubu"
			},
			{
				id: "ayt-din",
				ad: "Din Kültürü"
			},
			{
				id: "ayt-deneme",
				ad: "Deneme"
			}
		]
	},
	dil: {
		ad: "YDT",
		dersler: [{
			id: "ydt-yabanci-dil",
			ad: "Yabancı Dil"
		}, {
			id: "ydt-deneme",
			ad: "Deneme"
		}]
	}
};
function bolumler(alan) {
	return [{
		ad: "TYT",
		dersler: TYT
	}, IKINCI[alan]];
}
var ADLAR = /* @__PURE__ */ new Map();
for (const alan of ALANLAR) for (const bolum of bolumler(alan.id)) for (const ders of bolum.dersler) ADLAR.set(ders.id, `${bolum.ad} ${ders.ad}`);
/** Listede olmayan bir ders gelirse kayıt yine görünsün diye kimliği yazılır. */
function dersAdi(dersId) {
	return ADLAR.get(dersId) ?? dersId;
}
// src/sure.ts
var DAKIKA = 6e4;
var SAAT = 60 * DAKIKA;
function dakika(ms) {
	return Math.max(0, Math.floor(ms / DAKIKA));
}
function dakikaYaz(dk) {
	if (dk < 1) return "1 dk’dan az";
	const sa = Math.floor(dk / 60);
	const kalan = dk % 60;
	if (sa === 0) return `${kalan} dk`;
	return kalan === 0 ? `${sa} sa` : `${sa} sa ${kalan} dk`;
}
// src/program.ts
var gunMs = (tarih) => Date.parse(`${tarih}T00:00:00Z`);
function tarihEkle(tarih, gun) {
	return new Date(gunMs(tarih) + gun * 864e5).toISOString().slice(0, 10);
}
/**
* Bugün hangi haftanın görevleri görünür? Hafta öğlen başlar, öğlen biter: iki haftanın
* ortak gününde saat 12.00'ye kadar biten, sonra başlayan hafta. Öbürü yoksa var olan görünür.
*/
function gununHaftasi(haftalar, bugun, saat) {
	const adaylar = haftalar.filter((h) => h.baslangic <= bugun && bugun <= h.bitis).sort((a, b) => a.baslangic.localeCompare(b.baslangic) || a.bitis.localeCompare(b.bitis));
	return adaylar.filter((h) => saat < 12 ? h.baslangic < bugun : bugun < h.bitis).at(-1) ?? adaylar.at(-1) ?? null;
}
var gorevSirasi = (a, b) => a.sira - b.sira || a.no - b.no || (a.id ?? "").localeCompare(b.id ?? "");
var bagHaftasi = (bag) => bag.slice(0, bag.indexOf("/"));
function kronometreEmegi(oturumlar) {
	const gunler = {};
	for (const o of oturumlar) {
		if (o.durum !== "tamam" || o.bitis === null) continue;
		const e = gunler[bugunTarihi(new Date(o.baslangic))] ??= {
			dk: 0,
			soru: 0
		};
		e.dk += dakika(o.bitis - o.baslangic);
		e.soru += o.soru ?? 0;
	}
	return gunler;
}
function gunlukEmek(kronometre, elle) {
	const gunler = {};
	for (const gun of /* @__PURE__ */ new Set([...Object.keys(kronometre), ...Object.keys(elle)])) {
		const e = {
			dk: Math.max(0, (kronometre[gun]?.dk ?? 0) + (elle[gun]?.dk ?? 0)),
			soru: Math.max(0, (kronometre[gun]?.soru ?? 0) + (elle[gun]?.soru ?? 0))
		};
		if (e.dk > 0 || e.soru > 0) gunler[gun] = e;
	}
	return gunler;
}
var emekToplami = (gunler, alan) => Object.values(gunler).reduce((t, e) => t + e[alan], 0);
/**
* Plandaki görevler ve emekleri. Planda karşılığı olmayan işaret ya da kronometre kaydı
* "Ekstra" olarak görünür; emek hiçbir zaman gizlenmez.
*/
function gorevleriKur(h, ilerlemeler, oturumlar) {
	const kayitlar = new Map(ilerlemeler.filter((i) => i.tur === "gorev").map((i) => [i.id, i]));
	const bagli = /* @__PURE__ */ new Map();
	for (const o of oturumlar) {
		if (!o.gorev || o.durum === "siliniyor" || bagHaftasi(o.gorev) !== h.id) continue;
		const id = o.gorev.slice(h.id.length + 1);
		bagli.set(id, [...bagli.get(id) ?? [], o]);
	}
	return [.../* @__PURE__ */ new Set([
		...Object.keys(h.gorevler),
		...kayitlar.keys(),
		...bagli.keys()
	])].map((id) => {
		const plan = h.gorevler[id];
		const kayit = kayitlar.get(id) ?? null;
		const kayitlari = bagli.get(id) ?? [];
		const kronometre = kronometreEmegi(kayitlari);
		const gunluk = gunlukEmek(kronometre, kayit?.elle ?? {});
		return {
			...plan ?? plansiz(kayit, kayitlari),
			id,
			hafta: h.id,
			yapildi: kayit?.yapildi ?? false,
			gercek: emekToplami(gunluk, "dk"),
			cozulen: emekToplami(gunluk, "soru"),
			gunluk,
			kronometre,
			bagli: kayitlari.length > 0,
			suruyor: kayitlari.some((o) => o.durum !== "tamam"),
			planda: !!plan,
			kayit
		};
	}).sort((a, b) => a.gun.localeCompare(b.gun) || gorevSirasi(a, b));
}
function plansiz(kayit, oturumlar) {
	const ortak = {
		no: 999,
		tur: "ekstra"
	};
	if (kayit) {
		const { gun, sira, ders, ad, yer, tahmini, hedefSoru, not } = kayit;
		return {
			...ortak,
			gun,
			sira,
			ders,
			ad,
			yer,
			tahmini,
			hedefSoru,
			not
		};
	}
	const ilk = oturumlar.reduce((a, b) => b.baslangic < a.baslangic ? b : a);
	return {
		...ortak,
		gun: bugunTarihi(new Date(ilk.baslangic)),
		sira: 99,
		ders: dersAdi(ilk.dersId),
		ad: "Yazıdan çıkarılan görev",
		yer: "ev",
		tahmini: null,
		hedefSoru: null,
		not: ""
	};
}
/** Kullanıcı dakikayı bilerek 0 yazdı mı? */
var sifirlandi = (g) => Object.values(g.kayit?.elle ?? {}).some((e) => e.sifir);
/**
* Kronometresiz ve elle dakika yazılmadan işaretlenen işin süresi: tahmini dakikası. Görevde dakika varsa,
* kullanıcı onu sonradan sıfırladıysa da, yalnızca o sayılır.
*/
function isaretSuresi(g) {
	const dakikali = sifirlandi(g) || [g.kronometre, g.kayit?.elle ?? {}].some((gunler) => Object.values(gunler).some((e) => e.dk !== 0));
	return g.yapildi && !g.suruyor && !dakikali ? g.tahmini ?? 0 : 0;
}
var dkYaz = (dk) => dk === 0 ? "0 dk" : dakikaYaz(dk);
// src/ortakDers.ts
/** Seçim listesindeki dersler, bölümsüz adlarıyla ve sırasıyla. */
var BILINEN = /* @__PURE__ */ new Map();
for (const alan of ALANLAR) for (const bolum of bolumler(alan.id)) for (const { ad } of bolum.dersler) if (!BILINEN.has(adAnahtari(ad))) BILINEN.set(adAnahtari(ad), ad);
[.../* @__PURE__ */ new Set([
	"paragraf",
	"matematik",
	"geometri",
	"fizik",
	"kimya",
	"biyoloji",
	"türkçe",
	...BILINEN.keys()
])];
/** "TYT Matematik", "ayt matematik" ve "Matematik" aynı derstir. */
function ortakDers(ders) {
	const yalin = ders.trim().replace(/^(tyt|ayt|ydt)[\s:–-]+(?=\S)/i, "");
	const anahtar = adAnahtari(yalin);
	return {
		anahtar,
		ad: BILINEN.get(anahtar) ?? yalin
	};
}
new Map(Object.entries({
	türkçe: "turkce",
	paragraf: "turkce",
	edebiyat: "turkce",
	matematik: "matematik",
	geometri: "matematik",
	fizik: "fizik",
	kimya: "kimya",
	biyoloji: "biyoloji",
	fen: "biyoloji",
	tarih: "sosyal",
	coğrafya: "sosyal",
	felsefe: "sosyal",
	din: "sosyal",
	sosyal: "sosyal",
	dil: "dil",
	ingilizce: "dil",
	deneme: "deneme"
}));
// src/skor.ts
var BOS = {
	plan: 0,
	yapilan: 0,
	calisilan: 0,
	bagsiz: 0,
	isaretten: 0,
	hedefSoru: 0,
	cozulen: 0
};
/**
* Bağlı olduğu hafta silinmiş kayıt da bunlardandır: hafta başka tarihle yeniden açılınca emek
* grafikten kaybolmasın.
*/
function bagsizKayitlar(h, haftalar, oturumlar) {
	const sonuc = {
		bagsiz: [],
		obur: []
	};
	for (const o of oturumlar) {
		if (o.durum !== "tamam" || o.gorev && haftalar.some((x) => x.id === bagHaftasi(o.gorev))) continue;
		const an = new Date(o.baslangic);
		sonuc[gununHaftasi(haftalar, bugunTarihi(an), an.getHours())?.id === h.id ? "bagsiz" : "obur"].push(o);
	}
	return sonuc;
}
/** Plan yazılı olduğu günde, emek verildiği günde sayılır. Günlerin toplamı her zaman haftanınkidir. */
function haftaSkoru({ hafta: h, gorevler, bagsiz, obur }, bugun) {
	const skorlar = /* @__PURE__ */ new Map();
	const ekle = (gun, degisen) => {
		const s = skorlar.get(gun) ?? { ...BOS };
		for (const [alan, n] of Object.entries(degisen)) s[alan] += n;
		skorlar.set(gun, s);
	};
	const icinde = (gun) => h.baslangic <= gun && gun <= h.bitis;
	/** Gün ve ders ders, işaretten gelen süre. */
	const isaretli = /* @__PURE__ */ new Map();
	for (const g of gorevler) {
		const kendiGunu = g.gun < h.baslangic ? h.baslangic : g.gun > h.bitis ? h.bitis : g.gun;
		const gunu = (gun) => icinde(gun) ? gun : kendiGunu;
		if (g.tur === "hedef") ekle(kendiGunu, {
			plan: g.tahmini ?? 0,
			hedefSoru: g.hedefSoru ?? 0
		});
		for (const [gun, e] of Object.entries(g.gunluk)) ekle(gunu(gun), {
			calisilan: e.dk,
			cozulen: e.soru
		});
		if (g.yapildi) {
			ekle(gunu(Object.keys(g.gunluk).filter((gun) => g.gunluk[gun].dk > 0).sort().at(-1) ?? kendiGunu), { yapilan: g.tahmini ?? g.gercek });
			const dk = isaretSuresi(g);
			if (dk > 0) {
				const dersler = isaretli.get(kendiGunu) ?? /* @__PURE__ */ new Map();
				const { anahtar } = ortakDers(g.ders);
				isaretli.set(kendiGunu, dersler.set(anahtar, (dersler.get(anahtar) ?? 0) + dk));
			}
		}
	}
	for (const [gun, dersler] of isaretli) for (const [anahtar, dk] of dersler) {
		const ayniDers = [...bagsiz, ...obur].filter((o) => ortakDers(dersAdi(o.dersId)).anahtar === anahtar);
		const isaretten = Math.max(0, dk - (kronometreEmegi(ayniDers)[gun]?.dk ?? 0));
		if (isaretten > 0) ekle(gun, {
			calisilan: isaretten,
			isaretten
		});
	}
	for (const [gun, e] of Object.entries(kronometreEmegi(bagsiz))) ekle(gun, {
		calisilan: e.dk,
		bagsiz: e.dk,
		cozulen: e.soru
	});
	const gunler = [];
	const hafta = { ...BOS };
	for (let gun = h.baslangic; gun <= h.bitis; gun = tarihEkle(gun, 1)) {
		if ((gun === h.baslangic || gun === h.bitis) && !(gun in h.gunler) && !skorlar.has(gun)) continue;
		const s = skorlar.get(gun) ?? BOS;
		const enAz = h.gunler[gun] ?? 0;
		const durum = enAz > 0 && s.calisilan >= enAz ? "tamam" : gun === bugun ? "bugun" : enAz > 0 && gun < bugun ? "eksik" : null;
		gunler.push({
			...s,
			gun,
			enAz,
			durum
		});
		for (const alan of Object.keys(BOS)) hafta[alan] += s[alan];
	}
	return {
		gunler,
		hafta
	};
}
// worker/kaynak.ts
/**
* Bildirim gönderen program. Cloudflare Workers'ta zamanlanmış çalışır; "npm run build" bu kaynaktan
* bildirim/worker.js dosyasını üretir. Hesapların hepsi uygulamanın kendi işlevleridir.
*/
/** Ücretsiz planın çalışma başına sınırı. */
var ISTEK_SINIRI = 50;
/**
* Türkiye saati, yıl boyunca UTC'nin 3 saat ilerisidir. Cloudflare'in yerel saati UTC'dir; zamanlar 3 saat
* ileri alınınca uygulamanın yerel saate bakan işlevleri Türkiye'nin gününü ve saatini görür.
*/
var TURKIYE = 3 * SAAT;
var YETKILER = "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging";
var JETON_ADRESI = "https://oauth2.googleapis.com/token";
/** Hata metnine anahtardan parça karışmasın diye asıl hata yazılmaz. */
function hesabiOku(metin) {
	if (!metin) throw new Error("SERVIS_HESABI adlı gizli değişken yok.");
	let hesap = {};
	try {
		hesap = JSON.parse(metin);
	} catch {}
	const { client_email, private_key, project_id } = hesap;
	if (!client_email || !private_key || !project_id) throw new Error("SERVIS_HESABI eksik ya da bozuk. İndirdiğin dosyanın tamamını yapıştır.");
	return {
		client_email,
		private_key,
		project_id
	};
}
var base64url = (b) => btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Servis hesabının imzalı giriş isteği. */
async function imzaliIstek(h, simdi) {
	const sn = Math.floor(simdi / 1e3);
	const metin = [{
		alg: "RS256",
		typ: "JWT"
	}, {
		iss: h.client_email,
		scope: YETKILER,
		aud: JETON_ADRESI,
		iat: sn,
		exp: sn + 3600
	}].map((x) => base64url(JSON.stringify(x))).join(".");
	const ham = atob(h.private_key.replace(/-----[^-]+-----|\s/g, ""));
	const tur = {
		name: "RSASSA-PKCS1-v1_5",
		hash: "SHA-256"
	};
	const anahtar = await crypto.subtle.importKey("pkcs8", Uint8Array.from(ham, (c) => c.charCodeAt(0)), tur, false, ["sign"]).catch(() => {
		throw new Error("SERVIS_HESABI içindeki anahtar okunamadı.");
	});
	const imza = await crypto.subtle.sign(tur.name, anahtar, new TextEncoder().encode(metin));
	return `${metin}.${base64url(String.fromCharCode(...new Uint8Array(imza)))}`;
}
var alanlar = (f = {}) => Object.fromEntries(Object.entries(f).map(([ad, d]) => [ad, coz(d)]));
/** Firestore'un REST biçimini uygulamanın kayıt biçimine çevirir. */
function coz(d) {
	if (d.mapValue) return alanlar(d.mapValue.fields);
	if (d.arrayValue) return (d.arrayValue.values ?? []).map(coz);
	if (d.integerValue !== void 0) return Number(d.integerValue);
	if (d.timestampValue !== void 0) return Date.parse(d.timestampValue) + TURKIYE;
	return d.stringValue ?? d.booleanValue ?? d.doubleValue ?? null;
}
var kayit = (b) => ({
	...alanlar(b.fields),
	id: b.name.slice(b.name.lastIndexOf("/") + 1)
});
function sorgu(koleksiyon, kosullar, herYerde = false) {
	const filters = kosullar.map(([fieldPath, op, value]) => ({ fieldFilter: {
		field: { fieldPath },
		op,
		value
	} }));
	return { structuredQuery: {
		from: [{
			collectionId: koleksiyon,
			...herYerde && { allDescendants: true }
		}],
		...filters.length > 0 && { where: { compositeFilter: {
			op: "AND",
			filters
		} } }
	} };
}
/** İstekler burada sayılır: sınır aşılırsa Cloudflare çalışmayı yarıda keser. */
var Baglanti = class {
	hesap;
	hak = ISTEK_SINIRI;
	jeton = "";
	kok;
	constructor(hesap) {
		this.hesap = hesap;
		this.kok = `projects/${hesap.project_id}/databases/(default)/documents`;
	}
	iste(adres, secenek) {
		this.hak--;
		return fetch(adres, secenek);
	}
	yetkili(adres, method, govde) {
		const headers = {
			Authorization: `Bearer ${this.jeton}`,
			"Content-Type": "application/json"
		};
		return this.iste(adres, {
			method,
			headers,
			...govde && { body: JSON.stringify(govde) }
		});
	}
	async gir(simdi) {
		const cevap = await this.iste(JETON_ADRESI, {
			method: "POST",
			body: new URLSearchParams({
				grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
				assertion: await imzaliIstek(this.hesap, simdi)
			})
		});
		if (!cevap.ok) throw new Error(`Google girişi kabul etmedi (${cevap.status}).`);
		this.jeton = (await cevap.json()).access_token;
	}
	/** `kisi`: kimin kayıtlarında aranacak; boşsa herkesinkinde. */
	async sor(kisi, ...s) {
		const yer = kisi === null ? this.kok : `${this.kok}/kullanicilar/${kisi}`;
		const cevap = await this.yetkili(`https://firestore.googleapis.com/v1/${yer}:runQuery`, "POST", sorgu(...s));
		if (!cevap.ok) throw new Error(`Kayıtlar okunamadı (${cevap.status}).`);
		return (await cevap.json()).flatMap((x) => x.document ?? []);
	}
	async cihazSil(c) {
		await this.yetkili(`https://firestore.googleapis.com/v1/${this.kok}/kullanicilar/${c.uid}/cihazlar/${encodeURIComponent(c.id)}`, "DELETE");
	}
	gonder(c, data, ttl) {
		return this.yetkili(`https://fcm.googleapis.com/v1/projects/${this.hesap.project_id}/messages:send`, "POST", { message: {
			fid: c.id,
			webpush: {
				headers: {
					TTL: String(ttl),
					Urgency: "high"
				},
				data
			}
		} });
	}
};
var tamamlar = (belgeler) => belgeler.map((b) => kayit(b)).filter((k) => k.durum === "tamam");
/** `simdi`: Türkiye saatine çekilmiş. null: bugün gönderilecek bir şey yok. */
async function mesajiKur(b, uid, tur, simdi) {
	const an = new Date(simdi);
	const bugun = bugunTarihi(an);
	const haftalar = tamamlar(await b.sor(uid, "haftalar", [[
		"bitis",
		"GREATER_THAN_OR_EQUAL",
		{ stringValue: bugun }
	]]));
	const h = gununHaftasi(haftalar, bugun, an.getHours());
	if (!h || !Object.values(h.gorevler).some((g) => g.gun === bugun)) return null;
	const ilerlemeler = tamamlar(await b.sor(uid, "ilerleme", [[
		"hafta",
		"EQUAL",
		{ stringValue: h.id }
	]]));
	if (tur === "aksam") {
		const kalan = gorevleriKur(h, ilerlemeler, []).filter((g) => g.gun === bugun && g.tur === "hedef" && !g.yapildi);
		if (kalan.length === 0) return null;
		return {
			baslik: "Bugün için bunlar kaldı",
			metin: `${[...new Set(kalan.map((g) => g.ders))].join(", ")}: ${kalan.length} iş`
		};
	}
	const geceYarisi = (gun) => ({ timestampValue: new Date(Date.parse(`${gun}T00:00:00Z`) - TURKIYE).toISOString() });
	const [bagli, gunun] = await Promise.all([b.sor(uid, "oturumlar", [[
		"gorev",
		"GREATER_THAN_OR_EQUAL",
		{ stringValue: `${h.id}/` }
	], [
		"gorev",
		"LESS_THAN",
		{ stringValue: `${h.id}0` }
	]]), b.sor(uid, "oturumlar", [[
		"baslangic",
		"GREATER_THAN_OR_EQUAL",
		geceYarisi(bugun)
	], [
		"baslangic",
		"LESS_THAN",
		geceYarisi(tarihEkle(bugun, 1))
	]])]);
	const gorevler = gorevleriKur(h, ilerlemeler, bagli.map((x) => kayit(x)));
	const skor = haftaSkoru({
		hafta: h,
		gorevler,
		...bagsizKayitlar(h, haftalar, gunun.map((x) => kayit(x)).filter((o) => !o.gorev || bagHaftasi(o.gorev).slice(11) >= bugun))
	}, bugun);
	const isler = gorevler.filter((g) => g.gun === bugun);
	const biten = isler.filter((g) => g.yapildi).length;
	const calisilan = skor.gunler.find((g) => g.gun === bugun)?.calisilan ?? 0;
	return {
		baslik: "Bugün neler yaptın?",
		metin: `${sonucu(biten, isler.length - biten)}. Çalışılan süre: ${dkYaz(calisilan)}`
	};
}
function sonucu(biten, kalan) {
	const hepsi = biten + kalan;
	if (hepsi === 1) return biten === 1 ? "1 iş vardı, bitti" : "1 iş vardı, bitmedi";
	if (kalan === 0) return `${hepsi} işin hepsi bitti`;
	return biten === 0 ? `${hepsi} işin hiçbiri bitmedi` : `${hepsi} işin ${iyelikli(biten)} bitti, ${iyelikli(kalan)} kaldı`;
}
/** Geç kalan bildirim gösterilmez: akşamki üç, geceki beş saat bekler. */
var OMUR = {
	aksam: 10800,
	gece: 18e3
};
async function gecersizMi(cevap) {
	if (cevap.status !== 404) return false;
	return !!(await cevap.json().catch(() => null))?.error?.details?.some((d) => d.errorCode === "UNREGISTERED");
}
async function calistir(zaman, ortam) {
	const simdi = zaman + TURKIYE;
	const tur = new Date(simdi).getHours() < 20 ? "aksam" : "gece";
	const b = new Baglanti(hesabiOku(ortam.SERVIS_HESABI));
	await b.gir(Date.now());
	const kisiler = /* @__PURE__ */ new Map();
	for (const belge of await b.sor(null, "cihazlar", [], true)) {
		const [uid, , id] = belge.name.split("/").slice(-3);
		const { durum, [tur]: acik } = alanlar(belge.fields);
		if (durum === "tamam" && acik === true) kisiler.set(uid, [...kisiler.get(uid) ?? [], {
			uid,
			id
		}]);
	}
	const sirali = [...kisiler].sort(([a], [z]) => a.localeCompare(z));
	const bas = sirali.length > 0 ? Math.floor(simdi / (24 * SAAT)) % sirali.length : 0;
	const sayilar = {
		kisi: sirali.length,
		gonderilen: 0,
		silinen: 0,
		hatali: 0,
		atlanan: 0
	};
	for (const [uid, cihazlar] of [...sirali.slice(bas), ...sirali.slice(0, bas)]) {
		if (b.hak < (tur === "aksam" ? 2 : 4) + 2 * cihazlar.length) {
			sayilar.atlanan++;
			continue;
		}
		try {
			const mesaj = await mesajiKur(b, uid, tur, simdi);
			if (!mesaj) continue;
			const data = {
				...mesaj,
				etiket: `${tur}-${bugunTarihi(new Date(simdi))}`
			};
			for (const c of cihazlar) {
				const cevap = await b.gonder(c, data, OMUR[tur]);
				if (cevap.ok) sayilar.gonderilen++;
				else if (await gecersizMi(cevap)) {
					await b.cihazSil(c);
					sayilar.silinen++;
				} else sayilar.hatali++;
			}
		} catch {
			sayilar.hatali++;
		}
	}
	console.log(tur, JSON.stringify(sayilar));
	if (sayilar.hatali > 0 && sayilar.gonderilen === 0) throw new Error("Hiç bildirim gönderilemedi.");
}
var kaynak_default = {
	/** Programın sayfası: Cloudflare'in önizlemesinde hata yerine bu yazar. Hiçbir kayıt okunmaz. */
	fetch: () => new Response("YKS Takip bildirim programı kurulu.", { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
	scheduled: (olay, ortam) => calistir(olay.scheduledTime, ortam)
};
export { kaynak_default as default };
