import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import PinMap from "@/components/pin-map";
import { AddHere, EditLink } from "@/components/visit-links";
import { photoPath } from "@/lib/cards";
import { allPlaces, allVisits, nearby } from "@/lib/content";
import { formatDistance } from "@/lib/geo";
import { asset, formatDate, slugify } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
// A static export needs at least one page per route, also before the first visit.
export const generateStaticParams = () => (allPlaces().length ? allPlaces().map(({ slug }) => ({ slug })) : [{ slug: "none-yet" }]);

const visitsTo = (slug: string) => allVisits().filter((v) => v.place.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const visits = visitsTo((await params).slug);
  if (!visits.length) return {};
  const { place } = visits[0];
  const cover = visits.find((v) => v.photos.length);
  const description = [place.architect, place.year, [place.city, place.country].filter(Boolean).join(", ")].filter(Boolean).join(". ");
  // Relative to metadataBase, which already includes the subfolder on github.io.
  const images = cover ? [`.${photoPath(cover, cover.photos[0].file)}`] : [];
  return { title: place.name, description, openGraph: { title: place.name, description, images } };
}

export default async function PlacePage({ params }: Props) {
  const visits = visitsTo((await params).slug);
  if (!visits.length) notFound();
  const { place } = visits[0];
  const near = nearby(place, 5000, 6);
  const facts = ([
    ["Architect", place.architect], ["Year", place.year], ["Type", place.kind], ["Address", place.address],
    ["City", place.city && <Link href={`/city/${slugify(place.city)}/`}>{place.city}</Link>], ["Country", place.country],
  ] as [string, ReactNode][]).filter(([, value]) => value);

  return (
    <article className="place">
      <h1 className="title">{place.name}</h1>
      <div className="place-layout">
        <aside>
          {facts.length > 0 && <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
          <PinMap position={{ lat: place.lat, lng: place.lng }} label={`Map showing ${place.name}`} />
          <a className="button primary" href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}>Get directions</a>
          <AddHere place={place.slug} />
          {near.length > 0 && (
            <section className="nearby">
              <h2>Also nearby</h2>
              <ul>{near.map(({ place: p, metres }) => <li key={p.slug}><Link href={`/places/${p.slug}/`}>{p.name}</Link> <small>{formatDistance(metres)}</small></li>)}</ul>
            </section>
          )}
        </aside>
        <div className="visits">
          {visits.map((visit) => (
            <section key={visit.id} className="visit">
              <p className="meta">
                {visit.visitedOn ? `Visited ${formatDate(visit.visitedOn)} by ${visit.author}` : `By ${visit.author}`}{" "}
                <EditLink place={place.slug} visit={visit.id} github={visit.github} />
              </p>
              {visit.body && <div className="prose">{visit.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>}
              {visit.photos.map((photo, i) => (
                <figure key={photo.file}>
                  <img src={asset(photoPath(visit, photo.file))} width={photo.width} height={photo.height} alt={photo.caption || `${place.name}, photo ${i + 1}`} loading={i ? "lazy" : "eager"} />
                  <figcaption><span>{photo.caption}</span><small>© {visit.author}</small></figcaption>
                </figure>
              ))}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
