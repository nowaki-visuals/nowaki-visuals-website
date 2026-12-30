import Cta from '@/components/Cta';
import { PREVIEW } from '@/lib/preview-photos';
import { pageMeta } from '@/lib/site';
import './page.css';

export const metadata = pageMeta(
  'About',
  'About nowaki visuals — an emerging photography business based in Naarm, founded by Seigo Suzuki.',
  { path: '/about' },
);

export default function About() {
  return (
    <>
      <main className="pg-about">
        <section className="page-hero wrap" data-screen-label="01 About Hero">
          <div className="counter rv">
            <b>01</b>
            <b>02</b>
          </div>
          <h1 className="h1 rv d1">About Us</h1>
          <p className="lede rv d2">nowaki visuals is an emerging photography business based in Naarm.</p>
        </section>

        <div className="banner" data-screen-label="Banner">
          <div className="ph rv" data-label="studio / crew">
            <img src={PREVIEW.aboutCrew.src} alt={PREVIEW.aboutCrew.alt} loading="lazy" decoding="async" />
          </div>
        </div>

        <section className="section" data-screen-label="02 Founder">
          <div className="wrap founder">
            <div className="ph rv" data-label="portrait — Seigo Suzuki">
              <img src={PREVIEW.aboutPortrait.src} alt={PREVIEW.aboutPortrait.alt} loading="lazy" decoding="async" />
            </div>
            <div className="rv d1">
              <div className="counter">
                <b>02</b>
                <b>02</b>
              </div>
              <h2 className="h1">Seigo Suzuki</h2>
              <div className="role">Founder</div>
            </div>
          </div>
        </section>
      </main>
      <Cta />
    </>
  );
}
