export interface PlaceFacts {
  name: string; architect: string; year: string; kind: string;
  address: string; city: string; country: string; lat: number; lng: number;
}
export interface Place extends PlaceFacts { slug: string }

export interface Photo { file: string; width: number; height: number; caption: string }

/** What visit.json holds. The notes sit next to it in notes.md. */
export interface VisitFile {
  author: string; github: string; visitedOn: string | null; savedAt: string; photos: Photo[];
}
export interface Visit extends VisitFile { id: string; body: string; place: Place }

/** index.json: what the browser needs to know about everything on the site. */
export interface SiteIndex {
  places: Place[];
  visits: { place: string; id: string; github: string; savedAt: string; visitedOn: string | null; cover: string | null; photos: number }[];
}

export const placeDir = (slug: string) => `content/places/${slug}`;
export const visitDir = (slug: string, id: string) => `${placeDir(slug)}/${id}`;
export const thumbOf = (file: string) => file.replace(/\.jpg$/, "-thumb.jpg");
