'use client';

import { useState } from 'react';

export type Notice = {
  date: string; // YYYY-MM-DD
  cat: 'closure' | 'pricing' | 'update';
  title: string;
  body: string;
  isNew?: boolean;
};

const FILTERS = [
  ['all', 'All'],
  ['closure', 'Closure'],
  ['pricing', 'Pricing'],
  ['update', 'Update'],
] as const;

const LABEL = { closure: 'Closure', pricing: 'Pricing', update: 'Update' };

function weekday(iso: string) {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { weekday: 'short', timeZone: 'UTC' });
}

export default function NewsList({ notices }: { notices: Notice[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [open, setOpen] = useState<Set<number>>(new Set());

  const toggle = (i: number) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <>
      {/* Only offer filters when there's more than one kind of notice to filter between. */}
      {new Set(notices.map((n) => n.cat)).size > 1 && (
      <div className="filters rv">
        {FILTERS.filter(([f]) => f === 'all' || notices.some((n) => n.cat === f)).map(([f, label]) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {label}
          </button>
        ))}
      </div>
      )}
      <ul className="news rv">
        {notices.map((n, i) => (
          <li
            key={n.date + n.title}
            className={`item${open.has(i) ? ' open' : ''}`}
            data-cat={n.cat}
            hidden={!(filter === 'all' || filter === n.cat)}
            onClick={() => toggle(i)}
          >
            <time dateTime={n.date}>
              {n.date.replaceAll('-', '.')}
              <small>{weekday(n.date)}</small>
            </time>
            <span className={`tag${n.cat === 'closure' ? ' closure' : ''}`}>{LABEL[n.cat]}</span>
            <h3>
              {n.title}
              {n.isNew && <span className="new" title="New"></span>}
            </h3>
            <i className="bx bx-plus"></i>
            <div className="body">{n.body}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
