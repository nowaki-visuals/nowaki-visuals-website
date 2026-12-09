'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { pageName, recordVisit, track } from '@/lib/analytics';

/**
 * Site-wide behaviours with no markup of their own:
 * - scroll reveal: any `.rv` element gets `.in` when it scrolls into view
 * - package-link tracking: clicks on `[data-package]` push an analytics event and a local count
 * - in-app page history, used by the contact form to record where an enquiry came from
 */
export default function SiteEffects() {
  const pathname = usePathname();

  useEffect(() => recordVisit(pathname), [pathname]);

  // Scroll reveal. A MutationObserver picks up `.rv` elements added by later
  // client-side navigations or state changes.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    const watch = (root: ParentNode) => root.querySelectorAll('.rv:not(.in)').forEach((el) => io.observe(el));
    watch(document);
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          if (n.matches('.rv:not(.in)')) io.observe(n);
          watch(n);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);

  // Package enquiry clicks.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest<HTMLElement>('[data-package]');
      if (!a) return;
      const pkg = a.dataset.package!;
      track({ event: 'package_enquiry_click', package: pkg, source_page: pageName(window.location.pathname) });
      try {
        const s = JSON.parse(localStorage.getItem('nowaki_pkg_clicks') || '{}');
        s[pkg] = (s[pkg] || 0) + 1;
        localStorage.setItem('nowaki_pkg_clicks', JSON.stringify(s));
      } catch {}
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return null;
}
