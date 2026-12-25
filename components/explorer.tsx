"use client";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { formatDate } from "@/lib/site";
import ExploreMap, { type MapPoint } from "./explore-map";

export interface Card extends MapPoint { key: string; year: string; kind: string; country: string; visitedOn: string | null; author: string }

const STEP = 36;
const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** The map and the cards under it, narrowed down together by the search box. */
export default function Explorer({ cards, cities }: { cards: Card[]; cities?: { slug: string; name: string; count: number }[] }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(STEP);
  const words = useDeferredValue(query);
  const found = useMemo(() => {
    const wanted = plain(words).split(/\s+/).filter(Boolean);
    if (!wanted.length) return cards;
    return cards.filter((c) => {
      const text = plain([c.name, c.architect, c.kind, c.city, c.country, c.year, c.author].join(" "));
      return wanted.every((word) => text.includes(word));
    });
  }, [cards, words]);
  const points = useMemo(() => [...new Map([...found].reverse().map((c) => [c.slug, c])).values()], [found]);

  return (
    <>
      {cities && (
        <div className="filters">
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(STEP); }}
            placeholder="Building, architect, city" aria-label="Search the repository" />
          <nav aria-label="Cities">{cities.map((c) => <Link key={c.slug} className="chip" href={`/city/${c.slug}/`}>{c.name} <small>{c.count}</small></Link>)}</nav>
        </div>
      )}
      <ExploreMap points={points} />
      {!found.length && <p className="note" role="status">Nothing matches “{query}” yet.</p>}
      <ul className="cards">
        {found.slice(0, shown).map((c) => (
          <li key={c.key}>
            <Link className="card" href={`/places/${c.slug}/`}>
              {c.thumb ? <img src={c.thumb} alt="" loading="lazy" /> : <span className="card-blank" aria-hidden="true">{c.name.slice(0, 1)}</span>}
              <span className="card-text">
                <strong>{c.name}</strong>
                <span>{[c.architect, c.year].filter(Boolean).join(", ") || c.kind}</span>
                <small>{[c.city, formatDate(c.visitedOn)].filter(Boolean).join(" / ")}</small>
                <small>By {c.author}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {found.length > shown && <p className="more"><button type="button" className="button" onClick={() => setShown((n) => n + STEP)}>Show more</button></p>}
    </>
  );
}
