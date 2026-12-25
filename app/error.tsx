"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="panel empty"><h1>Something broke</h1><p>The page didn't load. Reload to try again.</p><button className="button primary" onClick={reset}>Try again</button></div>;
}
