import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Explorer from "@/components/explorer";
import { toCard } from "@/lib/cards";
import { allCities, allVisits } from "@/lib/content";
import { slugify } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
// A static export needs at least one page per route, also before the first visit.
export const generateStaticParams = () => (allCities().length ? allCities().map(({ slug }) => ({ slug })) : [{ slug: "none-yet" }]);

const visitsIn = (slug: string) => allVisits().filter((v) => v.place.city && slugify(v.place.city) === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [first] = visitsIn((await params).slug);
  return first ? { title: `Architecture in ${first.place.city}` } : {};
}

export default async function City({ params }: Props) {
  const visits = visitsIn((await params).slug);
  if (!visits.length) notFound();
  const { place } = visits[0];
  const places = new Set(visits.map((v) => v.place.slug)).size;
  return (
    <>
      <div className="title-row">
        <h1 className="title">{place.city}</h1>
        <p className="meta">{[place.country, `${places} ${places === 1 ? "place" : "places"}`].filter(Boolean).join(" / ")}</p>
        <Link className="button push" href="/">All cities</Link>
      </div>
      <Explorer cards={visits.map(toCard)} />
    </>
  );
}
