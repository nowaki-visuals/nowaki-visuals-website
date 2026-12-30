import Link from 'next/link';
import Cta from '@/components/Cta';
import Packages from '@/components/Packages';
import Slider from '@/components/Slider';
import { HERO_PHOTOS, PREVIEW } from '@/lib/preview-photos';
import { REVIEWS } from '@/lib/reviews';
import { pageMeta } from '@/lib/site';
import Testimonials from './Testimonials';
import './page.css';

export const metadata = pageMeta(
  'nowaki visuals — Identity in Focus',
  'Event photography and videography in Naarm (Melbourne) by nowaki visuals. Fixed-price packages, 15 preview photos by the next business day.',
  { absolute: true, path: '/' },
);

const LATEST = [
  { title: 'DES CRUISE', meta: 'Event · Private album', label: 'des cruise', photo: PREVIEW.cruise },
  { title: 'Seigo’s Friend’s Wedding', meta: 'Wedding · Private album', label: 'wedding', photo: PREVIEW.wedding },
  { title: 'EDGE VOLLEYBALL First Tournament', meta: 'Sport · Private album', label: 'volleyball', photo: PREVIEW.volleyball },
];

export default function Home() {
  return (
    <>
      <main className="pg-home">
        {/* 01 HERO */}
        <section className="hero" data-screen-label="01 Hero">
          <div className="hero-grid" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((c) => (
              <div className="hero-col" key={c}>
                <div className={`ph${c % 2 ? ' mid' : ''}`}>
                  <img src={HERO_PHOTOS[c * 2].src} alt="" decoding="async" />
                </div>
                <div className={`ph${c % 2 ? '' : ' mid'}`}>
                  <img src={HERO_PHOTOS[c * 2 + 1].src} alt="" decoding="async" />
                </div>
              </div>
            ))}
          </div>
          <div className="hero-copy wrap">
            <div className="counter rv">
              <b>01</b>
              <b>06</b>
            </div>
            <h1 className="h1 rv d1">Identity in Focus.</h1>
            <p className="lede rv d2">Photography and videography for events, based in Naarm.</p>
            <div className="btn-row rv d3" style={{ justifyContent: 'center' }}>
              <Link className="btn" href="/contact?src=home-hero">
                Contact Us
              </Link>
              <a className="btn light" href="#packages">
                View Packages
              </a>
            </div>
          </div>
        </section>

        {/* 02 ABOUT */}
        <section className="section" id="about" data-screen-label="02 About" style={{ paddingBottom: 0 }}>
          <div className="wrap about-head rv">
            <h2 className="h1" style={{ marginBottom: 30 }}>
              About Us
            </h2>
            <p className="lede">nowaki visuals is an emerging photography business based in Naarm.</p>
          </div>
          <div className="about-body">
            <div className="about-band"></div>
            <div className="about-grid">
              <div className="about-side rv">
                <div className="counter" style={{ margin: 0 }}>
                  <b>02</b>
                  <b>06</b>
                </div>
                <a className="down" href="#services" aria-label="Scroll to services">
                  <i className="bx bx-chevron-down"></i>
                </a>
              </div>
              <div className="rv d1">
                <div className="ph about-img" data-label="studio / team portrait">
                  <img src={PREVIEW.studio.src} alt={PREVIEW.studio.alt} loading="lazy" decoding="async" />
                </div>
                <div className="about-stats" style={{ marginTop: 60 }}>
                  <div>
                    <b>15</b>preview photos · next business day
                  </div>
                  <div>
                    <b>4</b>business days · full photo gallery
                  </div>
                  <div>
                    <b>90</b>days · private gallery access
                  </div>
                </div>
                <Link className="btn light" href="/about" style={{ marginTop: 50 }}>
                  More About Us
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 03 SERVICES */}
        <section className="section" id="services" data-screen-label="03 Services">
          <div className="wrap center sec-head rv">
            <div className="counter">
              <b>03</b>
              <b>06</b>
            </div>
            <h2 className="h1">Our Services</h2>
            <p className="lede">Professional photography and videography, delivered privately.</p>
          </div>
          <Slider className="svc">
            <Link className="card" href="/services#packages">
              <div className="num">01</div>
              <h3 className="h3">Photography</h3>
              <p className="muted">Edited event photographs. Full gallery in 4 business days.</p>
              <span className="more">
                View packages <i className="bx bx-right-arrow-alt"></i>
              </span>
            </Link>
            <Link className="card" href="/services#packages">
              <div className="num">02</div>
              <h3 className="h3">Videography</h3>
              <p className="muted">Short-form highlight video. First cut in 6 business days.</p>
              <span className="more">
                View packages <i className="bx bx-right-arrow-alt"></i>
              </span>
            </Link>
            <Link className="card" href="/services#pkg-event-story">
              <div className="num">03</div>
              <h3 className="h3">Photo + Video</h3>
              <p className="muted">Photos and a short highlight video in one package — our most popular choice.</p>
              <span className="more">
                See Event Story <i className="bx bx-right-arrow-alt"></i>
              </span>
            </Link>
            <Link className="card" href="/contact?package=custom" data-package="custom">
              <div className="num">04</div>
              <h3 className="h3">Custom Quote</h3>
              <p className="muted">
                Second shooter, rush delivery, high-resolution formats and more — tailored to your event.
              </p>
              <span className="more">
                Enquire <i className="bx bx-right-arrow-alt"></i>
              </span>
            </Link>
          </Slider>
          <div className="btn-row svc-cta" style={{ justifyContent: 'center' }}>
            <Link className="btn" href="/contact?src=home-services">
              Enquire now!
            </Link>
            <Link className="btn light" href="/services">
              Browse All Services
            </Link>
          </div>
        </section>

        {/* 04 PACKAGES */}
        <section className="section" id="packages" data-screen-label="04 Packages" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="center sec-head rv">
              <div className="counter">
                <b>04</b>
                <b>06</b>
              </div>
              <h2 className="h1">Packages</h2>
              <p className="lede">
                Fixed-price packages for corporate events. Weddings and other occasions — request a custom quote.
              </p>
            </div>
            <Packages />
            <p className="fine center">
              Prices in AUD. Travel outside Melbourne CBD &amp; Carlton and any applicable surcharges are confirmed in
              your written quote before booking.
            </p>
          </div>
        </section>

        {/* FEATURED ALBUM */}
        <section className="feature" data-screen-label="Featured Album">
          <div className="ph" data-label="featured album cover — full bleed">
            <img src={PREVIEW.featured.src} alt={PREVIEW.featured.alt} loading="lazy" decoding="async" />
          </div>
          <div className="feature-title rv">
            <span>Featured album</span>
            <h3>Seigo’s Friend’s Wedding</h3>
          </div>
          <div className="feature-bar rv">
            <div className="chips">
              <span className="chip">
                <i className="bx bxs-camera"></i>Nikon D850
              </span>
              <span className="chip">
                <i className="bx bxs-calendar-event"></i>Feb 02, 2023
              </span>
              <span className="chip">
                <i className="bx bxs-map"></i>Wedding
              </span>
            </div>
            <Link className="btn" href="/album">
              Browse Album
            </Link>
          </div>
        </section>

        {/* 05 TESTIMONIALS */}
        <section className="section" data-screen-label="05 Testimonials">
          <div className="wrap testi-wrap">
            <div className="testi-head rv" style={{ maxWidth: 571 }}>
              <div className="counter">
                <b>05</b>
                <b>06</b>
              </div>
              <h2 className="h1" style={{ marginBottom: 30 }}>
                {REVIEWS.length ? 'Client reviews' : 'What you can count on'}
              </h2>
              <p className="lede">
                {REVIEWS.length
                  ? 'Selected reviews from our clients on Google.'
                  : 'What every event booked with nowaki visuals includes.'}
              </p>
            </div>
            <div className="ph testi-img rv d1" data-label="client photo">
              <img src={PREVIEW.client.src} alt={PREVIEW.client.alt} loading="lazy" decoding="async" />
            </div>
            <div className="testi">
              <Testimonials />
            </div>
          </div>
        </section>

        {/* 06 LATEST WORK */}
        <section className="section" data-screen-label="06 Latest Work" style={{ paddingTop: 60 }}>
          <div className="wrap center sec-head rv">
            <div className="counter">
              <b>06</b>
              <b>06</b>
            </div>
            <h2 className="h1">Latest Work</h2>
            <p className="lede">Client galleries are private: we’ll email you a link when your photos are ready.</p>
          </div>
          <div className="wrap work">
            {LATEST.map((w, i) => (
              <Link key={w.title} className={`work-row${i % 2 ? ' flip' : ''}`} href="/album">
                <div className="copy rv">
                  <h3 className="h2">{w.title}</h3>
                  <p className="muted">{w.meta}</p>
                  <span className="btn" style={{ alignSelf: 'start' }}>
                    Browse Album
                  </span>
                </div>
                <div className="zoom">
                  <div className="ph" data-label={w.label}>
                    <img src={w.photo.src} alt={w.photo.alt} loading="lazy" decoding="async" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
          <div className="btn-row" style={{ justifyContent: 'center', marginTop: 60 }}>
            <Link className="btn light" href="/album">
              View All Albums
            </Link>
          </div>
        </section>
      </main>
      <Cta />
    </>
  );
}
