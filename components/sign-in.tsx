"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signIn } from "@/lib/github";
import { REPO } from "@/lib/site";

const [OWNER, NAME] = REPO.split("/");
const NEW_TOKEN = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: "Arqrepo on this device", description: `Lets the site publish visits to ${REPO}.`, target_name: OWNER, expires_in: "366", contents: "write",
})}`;

export default function SignIn() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(String(new FormData(event.currentTarget).get("token")).trim());
      router.push("/my-visits/");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="panel form narrow" onSubmit={submit}>
      <p>This site has no server, so you publish with your own GitHub account. You do this once per device.</p>
      <ol>
        <li><a href={NEW_TOKEN} target="_blank" rel="noreferrer">Create a token on GitHub</a>. The name and permission are filled in.</li>
        <li>Under “Repository access”, choose “Only select repositories” and pick <strong>{NAME}</strong>.</li>
        <li>Generate it and paste it here.</li>
      </ol>
      <label>GitHub token<input name="token" type="password" required autoComplete="current-password" placeholder="github_pat_…" />
        <small>It stays in this browser and is only sent to GitHub.</small>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>Sign in</button>
    </form>
  );
}
