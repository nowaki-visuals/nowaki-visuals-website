'use client';

import { useEffect, useState } from 'react';

/** Sticky category list that highlights the section currently in view. */
export default function QaNav({ groups }: { groups: { id: string; title: string }[] }) {
  const [active, setActive] = useState(-1); // none highlighted until the first scroll, as before

  useEffect(() => {
    const onScroll = () => {
      let i = 0;
      groups.forEach((g, k) => {
        const el = document.getElementById(g.id);
        if (el && el.getBoundingClientRect().top < 200) i = k;
      });
      setActive(i);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [groups]);

  return (
    <nav className="qa-cats rv">
      {groups.map((g, k) => (
        <a key={g.id} href={`#${g.id}`} className={k === active ? 'on' : ''}>
          {g.title}
        </a>
      ))}
    </nav>
  );
}
