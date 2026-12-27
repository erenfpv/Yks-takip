/** Sayının okunuşundaki son parça: 0–9 birler, sonra onluklar, yüz. */
function sonParca(n: number): number {
  if (n % 10 !== 0) return n % 10;
  if (n % 100 !== 0) return n % 100;
  return n === 0 ? 0 : 100;
}

const IYELIK: Record<number, string> = {
  0: 'ı', 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u',
  10: 'u', 20: 'si', 30: 'u', 40: 'ı', 50: 'si', 60: 'ı', 70: 'i', 80: 'i', 90: 'ı', 100: 'ü',
};

const BULUNMA: Record<number, string> = {
  0: 'da', 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da',
  10: 'da', 20: 'de', 30: 'da', 40: 'ta', 50: 'de', 60: 'ta', 70: 'te', 80: 'de', 90: 'da', 100: 'de',
};

/** 4 işin 2’si */
export const iyelikli = (n: number): string => `${n}’${IYELIK[sonParca(n)]}`;

/** 19:12’de. Dakika sıfırsa saat okunur: 19:00’da. */
export function saatte(saat: string): string {
  const [sa = 0, dk = 0] = saat.split(':').map(Number);
  return `${saat}’${BULUNMA[sonParca(dk === 0 ? sa : dk)]}`;
}
