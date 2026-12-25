"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { addPending, deleteDraft, fetchIndex, getDraft, putDraft, type Fields } from "@/lib/device";
import { distanceMetres, type Position } from "@/lib/geo";
import { describePoint, searchPlaces, type Found } from "@/lib/geocode";
import { commit, getAccount, listFolder, rawUrl, readText, type Change } from "@/lib/github";
import { readFacts, shrink } from "@/lib/photos";
import { KINDS, slugify } from "@/lib/site";
import { placeDir, thumbOf, visitDir, type Photo, type Place, type PlaceFacts, type VisitFile } from "@/lib/types";
import PinMap from "./pin-map";

interface FormPhoto {
  key: string; url: string | null; caption: string; width: number; height: number;
  file: string | null; // already in the repository
  large: Blob | null; thumb: Blob | null; // new, waiting to be published
  fileName: string; error: string | null;
}
/** The published visit being edited. */
interface Editing { slug: string; id: string; visit: VisitFile; hadNotes: boolean }

const EMPTY: Fields = { name: "", architect: "", year: "", kind: "", address: "", city: "", country: "", visitedOn: "", body: "" };
const MAX_PHOTOS = 40;
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => (b % 36).toString(36)).join("");
const factsOf = ({ name, architect, year, kind, address, city, country }: PlaceFacts) => ({ name, architect, year, kind, address, city, country });
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Reads ?draft=, ?place=&visit= or ?at= and remounts the form when it changes. */
export default function VisitForm() {
  const query = useSearchParams();
  const place = query.get("place");
  const visit = query.get("visit");
  const editing = place && visit ? { place, visit } : null;
  return (
    <>
      <h1 className="title">{editing ? "Edit visit" : "Add a visit"}</h1>
      <Form key={editing ? `${place}/${visit}` : query.get("draft") ?? query.get("at") ?? "new"} edit={editing} draft={query.get("draft")} at={query.get("at")} />
    </>
  );
}

function Form({ edit, draft, at }: { edit: { place: string; visit: string } | null; draft: string | null; at: string | null }) {
  const router = useRouter();
  const [draftId] = useState(() => draft ?? randomId() + randomId());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [position, setPosition] = useState<Position | null>(null);
  const [placeSlug, setPlaceSlug] = useState<string | null>(null);
  const [photos, setPhotos] = useState<FormPhoto[]>([]);
  const [known, setKnown] = useState<Place[]>([]);
  const [results, setResults] = useState<Found[] | null>(null);
  const [query, setQuery] = useState("");
  const [placeNote, setPlaceNote] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [busy, setBusy] = useState("");
  const files = useRef(new Map<string, File>());
  const positionRef = useRef<Position | null>(null);

  const working = photos.filter((p) => !p.url && !p.error).length;
  const nearby = position && !placeSlug
    ? known.map((place) => ({ place, metres: distanceMetres(position, place) })).filter((p) => p.metres <= 250).sort((a, b) => a.metres - b.metres).slice(0, 5)
    : [];
  const set = (name: keyof Fields, value: string) => setFields((f) => ({ ...f, [name]: value }));
  const place = (to: Position | null) => { positionRef.current = to; setPosition(to); };
  const fillBlanks = (facts: Partial<Fields>) => setFields((f) => {
    const next = { ...f };
    for (const [name, value] of Object.entries(facts) as [keyof Fields, string][]) if (value && !next[name]) next[name] = value;
    return next;
  });

  // ---------- opening ----------

  useEffect(() => {
    let stopped = false;
    async function load() {
      if (edit) {
        const dir = visitDir(edit.place, edit.visit);
        const [placeText, visitText, notes] = await Promise.all([
          readText(`${placeDir(edit.place)}/place.json`), readText(`${dir}/visit.json`), readText(`${dir}/notes.md`),
        ]);
        if (stopped) return;
        if (!placeText || !visitText) throw new Error("This visit is no longer in the repository.");
        const facts = JSON.parse(placeText) as PlaceFacts;
        const visit = JSON.parse(visitText) as VisitFile;
        setEditing({ slug: edit.place, id: edit.visit, visit, hadNotes: notes !== null });
        setFields({ ...factsOf(facts), visitedOn: visit.visitedOn ?? "", body: notes?.trim() ?? "" });
        place({ lat: facts.lat, lng: facts.lng });
        setPlaceSlug(edit.place);
        setPhotos(visit.photos.map((p) => ({ ...p, key: p.file, url: rawUrl(`${dir}/${thumbOf(p.file)}`), large: null, thumb: null, fileName: "", error: null })));
      } else {
        const index = await fetchIndex().catch(() => null);
        if (stopped) return;
        setKnown(index?.places ?? []);
        const saved = draft ? await getDraft(draft).catch(() => undefined) : undefined;
        if (stopped) return;
        if (saved) {
          setFields(saved.fields);
          place(saved.position);
          setPlaceSlug(saved.placeSlug);
          setPhotos(saved.photos.map((p) => ({ ...p, url: URL.createObjectURL(p.thumb), file: null, fileName: "", error: null })));
        } else if (at) {
          const here = index?.places.find((p) => p.slug === at);
          if (here) useExisting(here);
        }
      }
      setStatus("ready");
    }
    load().catch((problem) => { if (!stopped) { setError((problem as Error).message); setStatus("failed"); } });
    return () => { stopped = true; };
    // The form is remounted when any of these change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- keeping a draft ----------

  async function keep(): Promise<void> {
    const ready = photos.filter((p) => p.large && p.thumb);
    await putDraft({
      id: draftId, fields, position, placeSlug, updatedAt: Date.now(),
      photos: ready.map((p) => ({ key: p.key, width: p.width, height: p.height, caption: p.caption, large: p.large!, thumb: p.thumb! })),
    });
    const url = new URL(window.location.href);
    if (url.searchParams.get("draft") !== draftId) {
      url.search = `?draft=${draftId}`;
      window.history.replaceState(window.history.state, "", url);
    }
  }
  const keepRef = useRef(keep);
  useEffect(() => { keepRef.current = keep; });

  // A new visit is saved on this device as you go, so a closed tab loses nothing.
  const started = photos.some((p) => p.large) || Object.values(fields).some(Boolean) || Boolean(position);
  useEffect(() => {
    if (edit || status !== "ready" || busy || !started) return;
    const timer = setTimeout(() => void keepRef.current().catch(() => {}), 600);
    return () => clearTimeout(timer);
  }, [edit, status, busy, started, fields, position, placeSlug, photos]);

  // ---------- the place ----------

  async function moveTo(to: Position, lookUp: boolean) {
    place(to);
    if (!lookUp) return;
    try {
      const [found] = await describePoint(to.lat, to.lng);
      // The name is left for the author: the nearest named thing is often a shop.
      if (found) fillBlanks({ address: found.address, city: found.city, country: found.country });
      setPlaceNote("");
    } catch (problem) {
      setPlaceNote((problem as Error).message);
    }
  }

  function locate() {
    if (!navigator.geolocation) return setPlaceNote("This browser can't share your location. Tap the map instead.");
    setPlaceNote("Finding you…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setPlaceNote(""); void moveTo({ lat: coords.latitude, lng: coords.longitude }, true); },
      () => setPlaceNote("Your location isn't available. Allow it in the browser settings, or tap the map."),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  async function search() {
    if (!query.trim()) return;
    setPlaceNote("Searching…");
    try {
      const found = await searchPlaces(query);
      setResults(found);
      setPlaceNote(found.length ? "" : "Nothing found. Try adding the city, or tap the map.");
    } catch (problem) {
      setPlaceNote((problem as Error).message);
    }
  }

  function choose(found: Found) {
    setResults(null);
    if (!editing) setPlaceSlug(null);
    const { name, address, city, country, architect, year } = found;
    setFields((f) => ({ ...f, name: name || f.name, address, city, country, architect: architect || f.architect, year: year || f.year }));
    void moveTo({ lat: found.lat, lng: found.lng }, false);
  }

  function useExisting(existing: Place) {
    setPlaceSlug(existing.slug);
    setFields((f) => ({ ...f, ...factsOf(existing) }));
    place({ lat: existing.lat, lng: existing.lng });
  }

  // ---------- photos ----------

  async function prepare(key: string) {
    const update = (change: Partial<FormPhoto>) => setPhotos((all) => all.map((p) => (p.key === key ? { ...p, ...change } : p)));
    update({ error: null });
    try {
      const small = await shrink(files.current.get(key)!);
      files.current.delete(key);
      update({ ...small, url: URL.createObjectURL(small.thumb) });
    } catch (problem) {
      update({ error: (problem as Error).message });
    }
  }

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const all = Array.from(event.target.files ?? []);
    event.target.value = "";
    const chosen = all.slice(0, Math.max(0, MAX_PHOTOS - photos.length));
    setError(chosen.length < all.length ? `One visit holds up to ${MAX_PHOTOS} photos. The rest were left out.` : "");
    const added = chosen.map((file): FormPhoto => {
      const key = randomId() + randomId();
      files.current.set(key, file);
      return { key, url: null, caption: "", width: 0, height: 0, file: null, large: null, thumb: null, fileName: file.name, error: null };
    });
    setPhotos((now) => [...now, ...added]);
    void (async () => {
      const facts = await Promise.all(chosen.map(readFacts));
      const date = facts.map((f) => f.date).filter(Boolean).sort()[0];
      if (date) fillBlanks({ visitedOn: date });
      if (positionRef.current || !chosen.length) return;
      const spot = facts.find((f) => f.lat !== undefined);
      if (spot) void moveTo({ lat: spot.lat!, lng: spot.lng! }, true);
      else setPlaceNote("These photos don't carry a location. Use your current one, search, or tap the map.");
    })();
    // One at a time: full-size photos fill a phone's memory quickly.
    for (const photo of added) await prepare(photo.key);
  }

  function removePhoto(photo: FormPhoto) {
    setPhotos((all) => all.filter((p) => p.key !== photo.key));
    files.current.delete(photo.key);
  }

  // ---------- publishing ----------

  async function freeSlug(): Promise<string> {
    const base = slugify(`${fields.name} ${fields.city}`);
    for (let n = 1; ; n += 1) {
      const slug = n === 1 ? base : `${base}-${n}`;
      if (!(await listFolder(placeDir(slug))).length) return slug;
    }
  }

  async function publish() {
    setError("");
    const account = getAccount();
    if (!account) return setError("Sign in first. This visit is kept as a draft on this device.");
    if (!fields.name.trim()) return setError("Give the place a name.");
    if (!position) return setError("Put the place on the map.");
    if (photos.some((p) => p.error)) return setError("Some photos couldn't be read. Retry or remove them first.");
    setBusy("Publishing…");
    try {
      const { visitedOn, body, ...facts } = fields;
      const trimmed = Object.fromEntries(Object.entries(facts).map(([k, v]) => [k, v.trim()])) as typeof facts;
      const slug = editing?.slug ?? placeSlug ?? await freeSlug();
      const savedAt = new Date().toISOString();
      const id = editing?.id ?? `${visitedOn || savedAt.slice(0, 10)}-${randomId()}`;
      const dir = visitDir(slug, id);
      const saved: Photo[] = photos.map((p) => ({ file: p.file ?? `${p.key}.jpg`, width: p.width, height: p.height, caption: p.caption.trim() }));
      const visit: VisitFile = {
        author: editing?.visit.author ?? account.name, github: editing?.visit.github ?? account.login,
        visitedOn: visitedOn || null, savedAt, photos: saved,
      };
      const changes: Change[] = [
        { path: `${placeDir(slug)}/place.json`, content: pretty({ ...trimmed, lat: Number(position.lat.toFixed(6)), lng: Number(position.lng.toFixed(6)) }) },
        { path: `${dir}/visit.json`, content: pretty(visit) },
      ];
      if (body.trim()) changes.push({ path: `${dir}/notes.md`, content: `${body.trim()}\n` });
      else if (editing?.hadNotes) changes.push({ path: `${dir}/notes.md`, content: null });
      for (const photo of photos) {
        if (photo.large && photo.thumb) {
          changes.push({ path: `${dir}/${photo.key}.jpg`, content: photo.large }, { path: `${dir}/${thumbOf(`${photo.key}.jpg`)}`, content: photo.thumb });
        }
      }
      for (const old of editing?.visit.photos ?? []) {
        if (!saved.some((p) => p.file === old.file)) changes.push({ path: `${dir}/${old.file}`, content: null }, { path: `${dir}/${thumbOf(old.file)}`, content: null });
      }
      await commit(`${editing ? "Update" : "Add"} visit: ${trimmed.name}`, changes, (done, total) => {
        if (total) setBusy(done < total ? `Uploading ${done + 1} of ${total}…` : "Publishing…");
      });
      addPending({ place: slug, visit: id, name: trimmed.name, savedAt, deleted: false });
      if (!editing) await deleteDraft(draftId).catch(() => {});
      router.push("/my-visits/");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy("");
    }
  }

  async function saveDraft() {
    try {
      await keep();
      router.push("/my-visits/");
    } catch {
      setError("This device couldn't keep the draft. Its storage may be full or blocked.");
    }
  }

  async function remove() {
    if (!editing || !confirm("Take this visit and its photos off the site? Older versions stay in the repository's history.")) return;
    setBusy("Deleting…");
    setError("");
    try {
      const [inPlace, inVisit] = await Promise.all([listFolder(placeDir(editing.slug)), listFolder(visitDir(editing.slug, editing.id))]);
      const changes: Change[] = inVisit.map((f) => ({ path: f.path, content: null }));
      if (!inPlace.some((f) => f.type === "dir" && f.name !== editing.id)) changes.push({ path: `${placeDir(editing.slug)}/place.json`, content: null });
      await commit(`Remove visit: ${fields.name}`, changes);
      addPending({ place: editing.slug, visit: editing.id, name: fields.name, savedAt: new Date().toISOString(), deleted: true });
      router.push("/my-visits/");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy("");
    }
  }

  // ---------- the page ----------

  const input = (name: keyof Fields, label: string, extra: Record<string, unknown> = {}) => (
    <label>{label}<input value={fields[name]} onChange={(e) => set(name, e.target.value)} {...extra} /></label>
  );

  if (status === "failed") return <p className="error" role="alert">{error}</p>;

  return (
    <form className="form visit-form" onSubmit={(e) => e.preventDefault()} aria-busy={status === "loading"}>
      <fieldset disabled={status === "loading" || Boolean(busy)}>
        <section className="panel">
          <h2>Photos</h2>
          <label className="drop">
            <input type="file" accept="image/*" multiple onChange={addFiles} />
            <strong>Add photos</strong>
            <small>If they carry a location and date, the pin and visit date fill in.</small>
          </label>
          {photos.length > 0 && (
            <ul className="photo-edit">
              {photos.map((photo, index) => (
                <li key={photo.key}>
                  <div className="photo-edit-image">
                    {photo.url ? <img src={photo.url} alt={photo.caption || `Photo ${index + 1}`} /> : <span>{photo.error ? "Not added" : "Preparing…"}</span>}
                    {index === 0 && <b>Cover</b>}
                  </div>
                  {photo.error ? <p className="error">{photo.fileName}: {photo.error}</p> : (
                    <input value={photo.caption} placeholder="Caption" aria-label={`Caption for photo ${index + 1}`} maxLength={300}
                      onChange={(e) => setPhotos((all) => all.map((p) => (p.key === photo.key ? { ...p, caption: e.target.value } : p)))} />
                  )}
                  <div className="photo-edit-actions">
                    {photo.error && files.current.has(photo.key) && <button type="button" onClick={() => void prepare(photo.key)}>Retry</button>}
                    {index > 0 && photo.url && <button type="button" onClick={() => setPhotos((all) => [photo, ...all.filter((p) => p.key !== photo.key)])}>Make cover</button>}
                    <button type="button" onClick={() => removePhoto(photo)}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Place</h2>
          <div className="search-row">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Building and city" aria-label="Search for a building"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }} />
            <button type="button" className="button" onClick={() => void search()}>Search</button>
            <button type="button" className="button" onClick={locate}>I'm here now</button>
          </div>
          {placeNote && <p className="note" role="status">{placeNote}</p>}
          {results && results.length > 0 && (
            <ul className="choices">
              {results.map((found) => <li key={`${found.lat},${found.lng}`}><button type="button" onClick={() => choose(found)}>{found.label}</button></li>)}
            </ul>
          )}
          <PinMap position={position} onMove={(to) => void moveTo(to, true)} label="Tap the map or drag the pin to set the location" />
          {nearby.length > 0 && (
            <div className="already">
              <strong>Already on the map nearby. Is it one of these?</strong>
              <ul className="choices">
                {nearby.map(({ place: near, metres }) => (
                  <li key={near.slug}><button type="button" onClick={() => useExisting(near)}>{near.name} <small>{Math.round(metres)} m away</small></button></li>
                ))}
              </ul>
            </div>
          )}
          {placeSlug && !edit && (
            <p className="note">Adding to a place that's already on the map. <button type="button" className="text-button" onClick={() => setPlaceSlug(null)}>Make it a new place</button></p>
          )}
          <div className="field-grid">
            <div className="wide">{input("name", "Name", { required: true, maxLength: 160 })}</div>
            {input("architect", "Architect", { maxLength: 200 })}
            {input("year", "Year", { maxLength: 40, placeholder: "1963 or 1957–63" })}
            {input("kind", "Type", { maxLength: 60, list: "kinds" })}
            {input("address", "Address", { maxLength: 240 })}
            {input("city", "City", { maxLength: 100 })}
            {input("country", "Country", { maxLength: 100 })}
          </div>
          <datalist id="kinds">{KINDS.map((kind) => <option key={kind} value={kind} />)}</datalist>
        </section>

        <section className="panel">
          <h2>Notes</h2>
          <div className="field-grid">{input("visitedOn", "Visited on", { type: "date" })}</div>
          <label>What did you see?
            <textarea rows={9} value={fields.body} maxLength={20000} onChange={(e) => set("body", e.target.value)}
              placeholder="Light, structure, how to get in, which side to walk around first." />
          </label>
        </section>
      </fieldset>

      <div className="save-bar">
        {error && <p className="error" role="alert">{error} {error.startsWith("Sign in") && <Link href="/login/">Sign in</Link>}</p>}
        <button type="button" className="button primary" disabled={Boolean(busy) || working > 0 || status !== "ready"} onClick={() => void publish()}>
          {busy || (working ? `Preparing ${working}…` : edit ? "Save changes" : "Publish")}
        </button>
        {!edit && <button type="button" className="button" disabled={Boolean(busy) || working > 0 || status !== "ready"} onClick={() => void saveDraft()}>Save draft</button>}
        {edit && <button type="button" className="button push" disabled={Boolean(busy) || status !== "ready"} onClick={() => void remove()}>Delete</button>}
      </div>
    </form>
  );
}
