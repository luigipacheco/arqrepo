"use client";
// The repository is the database. Signing in means giving this browser a GitHub
// token that may write to it; publishing a visit is one commit, and the commit
// makes GitHub rebuild the site.
import { useSyncExternalStore } from "react";
import { BRANCH, REPO } from "./site";

const API = "https://api.github.com";
const KEY = "arqrepo:github";

export interface Account { token: string; login: string; name: string }

// ---------- who is signed in ----------

let snapshot: { raw: string | null; account: Account | null } = { raw: null, account: null };
const listeners = new Set<() => void>();

export function getAccount(): Account | null {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (raw !== snapshot.raw) {
    let account: Account | null = null;
    try { account = JSON.parse(raw ?? "null"); } catch { /* damaged: treat as signed out */ }
    snapshot = { raw, account };
  }
  return snapshot.account;
}

function store(account: Account | null) {
  if (account) localStorage.setItem(KEY, JSON.stringify(account));
  else localStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

export function useAccount(): Account | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
    },
    getAccount,
    () => null,
  );
}

export const signOut = () => store(null);

// ---------- talking to GitHub ----------

class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(path: string, method = "GET", body?: unknown, token = getAccount()?.token): Promise<T> {
  if (!token) throw new GitHubError(401, "Sign in first. Your visit is kept on this device.");
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method, cache: "no-store", body: body === undefined ? undefined : JSON.stringify(body),
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28" },
    });
  } catch {
    throw new GitHubError(0, "No connection to GitHub. Your visit is kept on this device; try again when you're online.");
  }
  if (response.ok) return (await response.json()) as T;
  const detail = ((await response.json().catch(() => null)) as { message?: string } | null)?.message ?? "";
  if (response.status === 401) throw new GitHubError(401, "GitHub no longer accepts this token. It may have expired. Sign in again with a new one.");
  if (response.status === 403 || response.status === 429) {
    throw new GitHubError(response.status, /rate limit/i.test(detail)
      ? "GitHub is asking us to slow down. Wait a few minutes and try again."
      : `This token can't write to ${REPO}. Create one with Contents set to read and write.`);
  }
  throw new GitHubError(response.status, `GitHub answered ${response.status}. ${detail}`.trim());
}

export async function signIn(token: string): Promise<void> {
  const user = await call<{ login: string; name: string | null }>("/user", "GET", undefined, token);
  let repo: { permissions?: { push?: boolean } };
  try {
    repo = await call(`/repos/${REPO}`, "GET", undefined, token);
  } catch (error) {
    if ((error as GitHubError).status === 404) throw new Error(`This token can't see ${REPO}. Under "Repository access", pick that repository.`);
    throw error;
  }
  if (!repo.permissions?.push) throw new Error(`${user.login} can't publish to ${REPO} yet. Ask its owner to add you as a collaborator.`);
  store({ token, login: user.login, name: user.name || user.login });
}

export async function listFolder(path: string): Promise<{ name: string; path: string; type: "file" | "dir" }[]> {
  try {
    return await call(`/repos/${REPO}/contents/${path}?ref=${BRANCH}`);
  } catch (error) {
    if ((error as GitHubError).status === 404) return [];
    throw error;
  }
}

/** Reads a text file as it is in the repository now, which can be newer than the site. */
export async function readText(path: string): Promise<string | null> {
  try {
    const { content } = await call<{ content: string }>(`/repos/${REPO}/contents/${path}?ref=${BRANCH}`);
    return new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  } catch (error) {
    if ((error as GitHubError).status === 404) return null;
    throw error;
  }
}

export const rawUrl = (path: string) => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path}`;

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve((reader.result as string).split(",")[1]);
  reader.onerror = () => reject(new Error("A photo couldn't be read from this device."));
  reader.readAsDataURL(blob);
});

/** A file to write, or null to delete it. */
export type Change = { path: string; content: string | Blob | null };

/** Saves every change as a single commit, so the site never sees half a visit. */
export async function commit(message: string, changes: Change[], onProgress?: (done: number, total: number) => void): Promise<void> {
  const repo = `/repos/${REPO}/git`;
  const blobs = changes.filter((c) => c.content instanceof Blob).length;
  let done = 0;
  const tree: { path: string; mode: "100644"; type: "blob"; content?: string; sha?: string | null }[] = [];
  for (const { path, content } of changes) {
    const entry = { path, mode: "100644", type: "blob" } as const;
    if (content === null) tree.push({ ...entry, sha: null });
    else if (typeof content === "string") tree.push({ ...entry, content });
    else {
      onProgress?.(done, blobs);
      const { sha } = await call<{ sha: string }>(`${repo}/blobs`, "POST", { content: await base64(content), encoding: "base64" });
      tree.push({ ...entry, sha });
      done += 1;
    }
  }
  onProgress?.(blobs, blobs);
  // Someone else may publish at the same moment: then build on their commit and try again.
  for (let attempt = 1; ; attempt += 1) {
    const { object: head } = await call<{ object: { sha: string } }>(`${repo}/ref/heads/${BRANCH}`);
    const { tree: base } = await call<{ tree: { sha: string } }>(`${repo}/commits/${head.sha}`);
    const { sha: newTree } = await call<{ sha: string }>(`${repo}/trees`, "POST", { base_tree: base.sha, tree });
    const { sha } = await call<{ sha: string }>(`${repo}/commits`, "POST", { message, tree: newTree, parents: [head.sha] });
    try {
      await call(`${repo}/refs/heads/${BRANCH}`, "PATCH", { sha });
      return;
    } catch (error) {
      if (![409, 422].includes((error as GitHubError).status) || attempt === 4) throw error;
    }
  }
}
