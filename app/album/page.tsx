import Link from 'next/link';
import Cta from '@/components/Cta';
import { PREVIEW } from '@/lib/preview-photos';
import { pageMeta } from '@/lib/site';
import './page.css';

export const metadata = pageMeta(
  'Album',
  'Private client albums from nowaki visuals. Password provided once your gallery is ready.',
  { path: '/album' },
);

// TODO(gallery): every album opens the demo /album-detail page. These become real
// albums from the database when the custom gallery (presigned URLs) is built.
const ALBUMS = [
  { title: 'Seigo’s Friend’s Wedding', cat: 'wedding', tone: '', wide: true, photo: PREVIEW.wedding },
  { title: 'DES CRUISE', cat: 'event', tone: 'mid', wide: false, photo: PREVIEW.cruise },
  { title: 'EDGE VOLLEYBALL First Tournament', cat: 'sport', tone: '', wide: false, photo: PREVIEW.volleyball },
];

export default function Album() {
  return (
    <>
      <main className="pg-album">
        <section className="page-hero wrap" data-screen-label="01 Album Hero">
          <div className="counter rv">
            <b>01</b>
            <b>01</b>
          </div>
          <h1 className="h1 rv d1">Album</h1>
          <p className="lede rv d2">Password will be provided once done.</p>
        </section>

        <section className="wrap" data-screen-label="02 Album Grid" style={{ paddingBottom: 'var(--sec)' }}>
          <div className="albums" id="albums">
            {ALBUMS.map((a) => (
              <Link key={a.title} className={`alb rv${a.wide ? ' wide' : ''}`} data-cat={a.cat} href="/album-detail">
                <div className="zoom">
                  <div className={`ph ${a.tone}`} data-label="cover">
                    <img src={a.photo.src} alt={a.photo.alt} loading="lazy" decoding="async" />
                  </div>
                  <span className="lock">
                    <i className="bx bxs-lock-alt"></i>
                  </span>
                </div>
                <h3 className="h3">{a.title}</h3>
              </Link>
            ))}
          </div>
          <p className="empty" id="empty">
            No albums match that search.
          </p>
        </section>
      </main>
      <Cta />
    </>
  );
}
