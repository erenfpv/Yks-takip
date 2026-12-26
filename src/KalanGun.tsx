import type { Alan } from './dersler';
import { kalanGun } from './sure';

const TYT_GUNU = '2027-06-19';
/** AYT ve YDT aynı gün. */
const IKINCI_GUN = '2027-06-20';

export function KalanGun({ alan, simdi }: { alan: Alan; simdi: number }) {
  return (
    <div className="kalan">
      <Sinav ad="TYT" tarih="19 Haziran 2027" gun={kalanGun(TYT_GUNU, simdi)} />
      <Sinav ad={alan === 'dil' ? 'YDT' : 'AYT'} tarih="20 Haziran 2027" gun={kalanGun(IKINCI_GUN, simdi)} />
    </div>
  );
}

function Sinav({ ad, tarih, gun }: { ad: string; tarih: string; gun: number }) {
  return (
    <div className="sinav">
      <span className="sinav-ad">{ad}</span>
      <span className="sinav-gun">{gun > 0 ? `${gun} gün` : gun === 0 ? 'Bugün' : 'Yapıldı'}</span>
      <span className="soluk">{tarih}</span>
    </div>
  );
}
