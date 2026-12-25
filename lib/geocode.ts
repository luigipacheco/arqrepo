// Building search through OpenStreetMap's Nominatim. Its policy allows one
// request a second and no search-as-you-type, so lookups run one at a time,
// only when asked for, and are remembered while the page is open.
// https://operations.osmfoundation.org/policies/nominatim/

export interface Found {
  name: string; label: string; lat: number; lng: number;
  address: string; city: string; country: string; architect: string; year: string;
}

const BASE = "https://nominatim.openstreetmap.org";
const memory = new Map<string, Found[]>();
let queue: Promise<unknown> = Promise.resolve();

interface NominatimResult {
  name?: string; display_name?: string; lat: string; lon: string;
  address?: Record<string, string>; extratags?: Record<string, string> | null;
}

function toFound(result: NominatimResult): Found {
  const a = result.address ?? {};
  const extra = result.extratags ?? {};
  return {
    name: result.name ?? "",
    label: result.display_name ?? "",
    lat: Number(result.lat),
    lng: Number(result.lon),
    address: [a.road, a.house_number].filter(Boolean).join(" "),
    city: a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? "",
    country: a.country ?? "",
    architect: (extra.architect ?? "").split(";").map((s) => s.trim()).filter(Boolean).join(", "),
    year: (extra.start_date ?? "").match(/\d{4}/)?.[0] ?? "",
  };
}

async function lookup(path: string): Promise<Found[]> {
  const known = memory.get(path);
  if (known) return known;
  const run = queue.then(async () => {
    try {
      const response = await fetch(`${BASE}${path}&accept-language=en`, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Nominatim answered ${response.status}`);
      const data = (await response.json()) as NominatimResult[] | (NominatimResult & { error?: string });
      return (Array.isArray(data) ? data : data.error ? [] : [data]).map(toFound);
    } catch (error) {
      console.error(error);
      throw new Error("Place lookup isn't answering. Set the pin on the map and type the details.");
    }
  });
  queue = run.catch(() => {}).then(() => new Promise((resolve) => setTimeout(resolve, 1000)));
  const found = await run;
  memory.set(path, found);
  return found;
}

const DETAILS = "format=jsonv2&addressdetails=1&extratags=1";

export const searchPlaces = (q: string) => lookup(`/search?${DETAILS}&limit=6&q=${encodeURIComponent(q.trim())}`);
export const describePoint = (lat: number, lng: number) =>
  lookup(`/reverse?${DETAILS}&zoom=18&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`);
