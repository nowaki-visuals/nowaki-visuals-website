import Cta from '@/components/Cta';
import { PREVIEW } from '@/lib/preview-photos';
import { pageMeta } from '@/lib/site';
import AlbumGallery from './AlbumGallery';
import './page.css';

export const metadata = pageMeta('Seigo’s Friend’s Wedding', 'Private client album by nowaki visuals.', {
  path: '/album-detail',
});

export default function AlbumDetail() {
  return (
    <>
      <main className="pg-album-detail">
        <section className="a-hero" data-screen-label="01 Album Cover">
          <div className="ph" data-label="album cover — full bleed">
            <img src={PREVIEW.albumCover.src} alt={PREVIEW.albumCover.alt} loading="lazy" decoding="async" />
          </div>
          <div className="a-hero-in">
            <h1 className="rv d1">Seigo’s Friend’s Wedding</h1>
            <div className="chips rv d2">
              <span className="chip">
                <i className="bx bxs-calendar-event"></i>Feb 02, 2023
              </span>
              <span className="chip">
                <i className="bx bxs-map"></i>Wedding
              </span>
            </div>
          </div>
        </section>
        <AlbumGallery />
      </main>
      <Cta />
    </>
  );
}
