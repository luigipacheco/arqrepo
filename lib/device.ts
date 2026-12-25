"use client";
// What lives on this device only: unfinished visits with their photos, and the
// list of changes GitHub is still building.
import type { Position } from "./geo";
import { asset } from "./site";
import type { SiteIndex } from "./types";

export interface Fields {
  name: string; architect: string; year: string; kind: string; address: string; city: string; country: string;
  visitedOn: string; body: string;
}
export interface DraftPhoto { key: string; width: number; height: number; caption: string; large: Blob; thumb: Blob }
export interface Draft { id: string; fields: Fields; position: Position | null; placeSlug: string | null; photos: DraftPhoto[]; updatedAt: number }

let database: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("arqrepo", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => { database = null; throw error; });
  return database;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = (await open()).transaction("drafts", mode);
  const request = work(transaction.objectStore("drafts"));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? request.error);
  });
}

export const listDrafts = async () =>
  (await run<Draft[]>("readonly", (s) => s.getAll())).sort((a, b) => b.updatedAt - a.updatedAt);
export const getDraft = (id: string) => run<Draft | undefined>("readonly", (s) => s.get(id));
export const putDraft = (draft: Draft) => run("readwrite", (s) => s.put(draft));
export const deleteDraft = (id: string) => run("readwrite", (s) => s.delete(id));

// ---------- waiting for the rebuild ----------

export interface Pending { place: string; visit: string; name: string; savedAt: string; deleted: boolean }
const PENDING = "arqrepo:pending";

export function getPending(): Pending[] {
  try { return JSON.parse(localStorage.getItem(PENDING) ?? "[]"); } catch { return []; }
}
function setPending(list: Pending[]) {
  try { localStorage.setItem(PENDING, JSON.stringify(list)); } catch { /* storage blocked */ }
}
export const addPending = (item: Pending) => setPending([...getPending().filter((p) => p.visit !== item.visit), item]);

/** Drops the changes the live site already shows, and returns the rest. */
export function settlePending(index: SiteIndex): Pending[] {
  const left = getPending().filter((p) => {
    const live = index.visits.find((v) => v.place === p.place && v.id === p.visit);
    return p.deleted ? Boolean(live) : !live || live.savedAt < p.savedAt;
  });
  setPending(left);
  return left;
}

/** The live site's index, past any cache. */
export async function fetchIndex(): Promise<SiteIndex> {
  const response = await fetch(`${asset("/index.json")}?t=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) throw new Error("The list of visits didn't load. Reload the page.");
  return response.json();
}
