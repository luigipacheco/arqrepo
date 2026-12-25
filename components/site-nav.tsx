"use client";
import Link from "next/link";
import { useAccount } from "@/lib/github";

export default function SiteNav() {
  return (
    <nav aria-label="Main">
      {useAccount() ? (
        <>
          <Link className="chip" href="/my-visits/">Visits</Link>
          <Link className="chip primary" href="/write/">Add visit</Link>
        </>
      ) : <Link className="chip" href="/login/">Sign in</Link>}
    </nav>
  );
}
