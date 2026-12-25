import type { Card } from "@/components/explorer";
import { asset } from "./site";
import { thumbOf, visitDir, type Visit } from "./types";

export const photoPath = (visit: Visit, file: string) => `/${visitDir(visit.place.slug, visit.id)}/${file}`;

export function toCard(visit: Visit): Card {
  const { slug, name, architect, year, kind, city, country, lat, lng } = visit.place;
  return {
    key: `${slug}/${visit.id}`, slug, name, architect, year, kind, city, country, lat, lng,
    visitedOn: visit.visitedOn, author: visit.author,
    thumb: visit.photos[0] ? asset(photoPath(visit, thumbOf(visit.photos[0].file))) : null,
  };
}
