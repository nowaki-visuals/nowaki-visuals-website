'use client';

import { Show, UserButton } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const LINKS: { href: string; label: string }[] = [
  { href: '/about', label: 'About' },
  { href: '/services', label: 'Service' },
  { href: '/album', label: 'Album' },
  { href: '/qa', label: 'Q&A' },
  { href: '/news', label: 'News' },
];

/** /album-detail counts as the Album section. */
function isActive(pathname: string, href: string) {
  if (href === '/album') return pathname === '/album' || pathname.startsWith('/album-detail');
  return pathname === href;
}

export default function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`nav${scrolled ? ' scrolled' : ''}${open ? ' open' : ''}`}>
      <div className="nav-in">
        <Link className="logo" href="/" aria-label="nowaki visuals — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-mark" src="/assets/logo-mark.png" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-word" src="/assets/logo-wordmark.png" alt="nowaki visuals" />
        </Link>
        <div className="nav-right">
          <nav className="nav-links">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={isActive(pathname, l.href) ? 'active' : ''}>
                {l.label}
              </Link>
            ))}
            <Link href="/contact" className={`mobile-only${pathname === '/contact' ? ' active' : ''}`}>
              Contact
            </Link>
          </nav>
          <Link className="btn" href="/contact">
            Contact Us
          </Link>
          {/* Only signed-in clients and Seigo see this; the public site looks unchanged. */}
          <Show when="signed-in">
            <UserButton />
          </Show>
          <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <i className={`bx ${open ? 'bx-x' : 'bx-menu'}`}></i>
          </button>
        </div>
      </div>
    </header>
  );
}
