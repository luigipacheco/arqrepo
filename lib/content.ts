import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Photo, Place, SiteIndex, Visit } from "./types";
import { slugify } from "./site";
import { distanceMetres } from "./geo";

// Reads content/ while the site is being built:
//
//   content/places/<place>/place.json
//   content/places/<place>/<visit>/visit.json, notes.md, photos
//
// A folder that can't be read is skipped with a warning, so one bad file never
// stops the whole site from rebuilding.

const ROOT = path.join(process.cwd(), "content", "places");
const FOLDER = /^[a-z0-9][a-z0-9-]*$/;
const PHOTO = /^[a-z0-9-]+\.jpg$/;

const folders = (dir: string) =>
  readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && FOLDER.test(d.name)).map((d) => d.name).sort();
const json = (file: string) => JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const day = (value: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(text(value)) && !Number.isNaN(Date.parse(text(value))) ? text(value) : null);

function readPlace(slug: string): Place {
  const raw = json(path.join(ROOT, slug, "place.json"));
  const { lat, lng } = raw;
  if (!text(raw.name)) throw new Error("the place has no name");
  if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw new Error("the place has no valid position");
  return {
    slug, lat, lng, name: text(raw.name), architect: text(raw.architect), year: text(raw.year), kind: text(raw.kind),
    address: text(raw.address), city: text(raw.city), country: text(raw.country),
  };
}

function readVisit(place: Place, id: string): Visit {
  const dir = path.join(ROOT, place.slug, id);
  const raw = json(path.join(dir, "visit.json"));
  const notes = path.join(dir, "notes.md");
  const photos = (Array.isArray(raw.photos) ? raw.photos : []).filter((p: Photo) =>
    PHOTO.test(p?.file) && p.width > 0 && p.height > 0 && existsSync(path.join(dir, p.file)));
  return {
    id, place, body: existsSync(notes) ? readFileSync(notes, "utf8").trim() : "",
    author: text(raw.author) || text(raw.github) || "Unknown", github: text(raw.github),
    visitedOn: day(raw.visitedOn), savedAt: text(raw.savedAt),
    photos: photos.map((p: Photo) => ({ file: p.file, width: Number(p.width), height: Number(p.height), caption: text(p.caption) })),
  };
}

function readAll(): Visit[] {
  if (!existsSync(ROOT)) return [];
  const visits: Visit[] = [];
  for (const slug of folders(ROOT)) {
    try {
      const place = readPlace(slug);
      for (const id of folders(path.join(ROOT, slug))) {
        try {
          visits.push(readVisit(place, id));
        } catch (error) {
          console.warn(`Skipped content/places/${slug}/${id}: ${(error as Error).message}`);
        }
      }
    } catch (error) {
      console.warn(`Skipped content/places/${slug}: ${(error as Error).message}`);
    }
  }
  const order = (v: Visit) => `${v.visitedOn ?? "0"} ${v.savedAt}`;
  return visits.sort((a, b) => (order(a) < order(b) ? 1 : -1));
}

let cached: Visit[] | null = null;

/** Every visit, newest first. */
export function allVisits(): Visit[] {
  if (process.env.NODE_ENV !== "production") return readAll();
  cached ??= readAll();
  return cached;
}

export function allPlaces(): Place[] {
  return [...new Map(allVisits().map((v) => [v.place.slug, v.place])).values()];
}

export function allCities(): { slug: string; name: string; count: number }[] {
  const cities = new Map<string, { slug: string; name: string; count: number }>();
  for (const { city } of allPlaces()) {
    if (!city) continue;
    const slug = slugify(city);
    const entry = cities.get(slug) ?? { slug, name: city, count: 0 };
    entry.count += 1;
    cities.set(slug, entry);
  }
  return [...cities.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function nearby(place: Place, radius: number, limit: number): { place: Place; metres: number }[] {
  return allPlaces()
    .filter((p) => p.slug !== place.slug)
    .map((p) => ({ place: p, metres: distanceMetres(place, p) }))
    .filter((p) => p.metres <= radius)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}

export function siteIndex(): SiteIndex {
  return {
    places: allPlaces(),
    visits: allVisits().map((v) => ({
      place: v.place.slug, id: v.id, github: v.github, savedAt: v.savedAt, visitedOn: v.visitedOn,
      cover: v.photos[0]?.file ?? null, photos: v.photos.length,
    })),
  };
}
