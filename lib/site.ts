// Change the name here and it changes everywhere.
export const SITE_NAME = "Arqrepo";
export const SITE_TAGLINE = "A repository for architecture";

export const REPO = process.env.NEXT_PUBLIC_REPO || "luigipacheco/arqrepo";
export const BRANCH = "main";

export const KINDS = [
  "Housing", "House", "Museum", "Library", "School", "University", "Religious", "Civic",
  "Office", "Theatre", "Market", "Station", "Bridge", "Memorial", "Public space", "Landscape",
  "Industrial", "Ruin",
];

/** The address of a file in public/, also when the site lives in a subfolder. */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;

export function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

const LETTERS: Record<string, string> = { ß: "ss", ø: "o", ł: "l", æ: "ae", œ: "oe", đ: "d", ð: "d", þ: "th", ı: "i" };

/** Folder and page names stay plain ASCII, so they work on every computer and in every link. */
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[ßøłæœđðþı]/g, (letter) => LETTERS[letter])
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  // Names in other scripts fall back to their character codes.
  return slug || Array.from(text.trim(), (c) => c.codePointAt(0)!.toString(16)).join("-").slice(0, 60);
}
