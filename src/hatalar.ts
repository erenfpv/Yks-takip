const METINLER: Record<string, string> = {
  'auth/invalid-credential': 'E-posta ya da parola yanlış.',
  'auth/wrong-password': 'E-posta ya da parola yanlış.',
  'auth/user-not-found': 'E-posta ya da parola yanlış.',
  'auth/email-already-in-use': 'Bu e-postayla zaten bir hesap var. “Giriş” bölümünden gir.',
  'auth/weak-password': 'Parola en az 6 karakter olmalı.',
  'auth/password-does-not-meet-requirements': 'Bu parola kabul edilmedi. Daha uzun bir parola dene.',
  'auth/invalid-email': 'E-posta adresi hatalı görünüyor.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.',
  'auth/network-request-failed': 'İnternete ulaşılamadı. Bağlantını kontrol et.',
  'auth/user-disabled': 'Bu hesap kapatılmış.',
  'auth/operation-not-allowed': 'E-postayla giriş henüz açılmamış. Uygulamanın sahibine haber ver.',
  'permission-denied': 'Davet kodu kabul edilmedi. Kodu sana verenle birlikte kontrol et.',
  unavailable: 'İnternete ulaşılamadı. Bağlantını kontrol et.',
};

export function hataMetni(hata: unknown): string {
  const kod = (hata as { code?: unknown } | null)?.code;
  return (typeof kod === 'string' && METINLER[kod]) || 'Bir şey ters gitti. Yeniden dene.';
}
