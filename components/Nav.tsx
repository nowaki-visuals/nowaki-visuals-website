'use client';

import { Show, UserButton, useUser } from '@clerk/nextjs';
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
  // Admin shortcuts are only a convenience: the admin pages and APIs check the role on the server.
  const { user } = useUser();
  const isAdmin = (user?.publicMetadata as { role?: unknown } | undefined)?.role === 'admin';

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
            <UserButton>
              {isAdmin ? (
                <UserButton.MenuItems>
                  <UserButton.Link label="Clients & albums" labelIcon={<i className="bx bx-grid-alt" />} href="/admin" />
                  <UserButton.Link label="Upload photos" labelIcon={<i className="bx bx-cloud-upload" />} href="/admin/upload" />
                </UserButton.MenuItems>
              ) : (
                <UserButton.MenuItems>
                  <UserButton.Link label="Your galleries" labelIcon={<i className="bx bx-images" />} href="/account" />
                </UserButton.MenuItems>
              )}
            </UserButton>
          </Show>
          <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <i className={`bx ${open ? 'bx-x' : 'bx-menu'}`}></i>
          </button>
        </div>
      </div>
    </header>
  );
}
