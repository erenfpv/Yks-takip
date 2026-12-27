import type { Alan } from './dersler';
import { kalanGun } from './sure';

const TYT_GUNU = '2027-06-19';
/** AYT ve YDT aynı gün. */
const IKINCI_GUN = '2027-06-20';

export function KalanGun({ alan, simdi }: { alan: Alan; simdi: number }) {
  const tyt = kalanGun(TYT_GUNU, simdi);
  return (
    <section className="ust-kart kalan" aria-label="Sınava kalan gün">
      <div className="sinav">
        <span className={tyt > 0 ? 'dev' : 'dev sozcuk'}>{tyt > 0 ? tyt : gunSozu(tyt)}</span>
        <span>
          {tyt > 0 && 'gün kaldı'}
          <span className="soluk">TYT, 19 Haziran</span>
        </span>
      </div>
      <div className="sinav">
        <span>
          {gunSozu(kalanGun(IKINCI_GUN, simdi))}
          <span className="soluk">{alan === 'dil' ? 'YDT' : 'AYT'}, 20 Haziran</span>
        </span>
      </div>
    </section>
  );
}

const gunSozu = (gun: number) => (gun > 0 ? `${gun} gün` : gun === 0 ? 'Bugün' : 'Yapıldı');
