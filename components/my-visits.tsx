"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { deleteDraft, fetchIndex, listDrafts, settlePending, type Draft, type Pending } from "@/lib/device";
import { signOut, useAccount } from "@/lib/github";
import { asset, formatDate, REPO } from "@/lib/site";
import { thumbOf, visitDir, type SiteIndex } from "@/lib/types";

const count = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

function DraftRow({ draft, onDelete }: { draft: Draft; onDelete: () => void }) {
  const first = draft.photos[0]?.thumb;
  const [cover, setCover] = useState<string | null>(null);
  useEffect(() => {
    if (!first) return;
    const url = URL.createObjectURL(first);
    setCover(url);
    return () => URL.revokeObjectURL(url);
  }, [first]);
  const name = draft.fields.name || "Unnamed place";
  return (
    <li>
      {cover ? <img src={cover} alt="" /> : <span className="card-blank" aria-hidden="true">{name.slice(0, 1)}</span>}
      <span><strong>{name}</strong><small>{[draft.fields.city, formatDate(draft.fields.visitedOn), count(draft.photos.length)].filter(Boolean).join(" / ")}</small></span>
      <button type="button" className="button" onClick={() => { if (confirm(`Delete the draft “${name}” and its photos?`)) onDelete(); }}>Delete</button>
      <Link className="button" href={`/write/?draft=${draft.id}`}>Finish</Link>
    </li>
  );
}

export default function MyVisits() {
  const account = useAccount();
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [index, setIndex] = useState<SiteIndex | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);

  useEffect(() => { listDrafts().then(setDrafts).catch(() => setError("This browser is blocking storage, so drafts can't be kept here.")); }, []);

  // Look again while GitHub is building, less and less often.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let tries = 0;
    async function check() {
      try {
        const fresh = await fetchIndex();
        if (stopped) return;
        const left = settlePending(fresh);
        setIndex(fresh);
        setPending(left);
        tries += 1;
        if (left.length && tries < 25) timer = setTimeout(check, 10_000 + tries * 1000);
        else if (left.length) setSlow(true);
      } catch (problem) {
        if (!stopped) setError((problem as Error).message);
      }
    }
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  const places = useMemo(() => new Map(index?.places.map((p) => [p.slug, p])), [index]);
  const mine = index?.visits.filter((v) => v.github === account?.login && !pending.some((p) => p.deleted && p.visit === v.id)) ?? [];

  return (
    <>
      <div className="title-row">
        <h1 className="title">My visits</h1>
        {account && <p className="meta">{account.name}</p>}
        {account && <button type="button" className="button push" onClick={() => { signOut(); router.push("/"); }}>Sign out</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {pending.length > 0 && (
        <div className="note" role="status">
          {slow ? <>GitHub is taking longer than usual. <a href={`https://github.com/${REPO}/actions`}>See the build</a></>
            : <>GitHub is rebuilding the site: {pending.map((p) => (p.deleted ? `removing ${p.name}` : p.name)).join(", ")}. This usually takes a minute or two.</>}
        </div>
      )}
      {drafts.length > 0 && (
        <section className="desk">
          <h2>Drafts</h2>
          <p>Kept on this device only. Clearing the browser&apos;s data removes them.</p>
          <ul className="desk-list">
            {drafts.map((d) => <DraftRow key={d.id} draft={d} onDelete={() => void deleteDraft(d.id).then(() => setDrafts((all) => all.filter((x) => x.id !== d.id)))} />)}
          </ul>
        </section>
      )}
      {mine.length > 0 && (
        <section className="desk">
          <h2>Published</h2>
          <ul className="desk-list">
            {mine.map((v) => {
              const place = places.get(v.place)!;
              return (
                <li key={`${v.place}/${v.id}`}>
                  {v.cover ? <img src={asset(`/${visitDir(v.place, v.id)}/${thumbOf(v.cover)}`)} alt="" loading="lazy" /> : <span className="card-blank" aria-hidden="true">{place.name.slice(0, 1)}</span>}
                  <span><strong>{place.name}</strong><small>{[place.city, formatDate(v.visitedOn), count(v.photos)].filter(Boolean).join(" / ")}</small></span>
                  <Link className="button" href={`/places/${v.place}/`}>View</Link>
                  <Link className="button" href={`/write/?place=${v.place}&visit=${v.id}`}>Edit</Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {index && !mine.length && !drafts.length && !pending.length && (
        <div className="panel empty"><h2>Nothing here yet</h2><Link className="button primary" href={account ? "/write/" : "/login/"}>{account ? "Add a visit" : "Sign in"}</Link></div>
      )}
    </>
  );
}
