"use client";
import Link from "next/link";
import { useAccount } from "@/lib/github";

export function EditLink({ place, visit, github }: { place: string; visit: string; github: string }) {
  if (useAccount()?.login !== github) return null;
  return <Link href={`/write/?place=${place}&visit=${visit}`}>Edit</Link>;
}

export function AddHere({ place }: { place: string }) {
  if (!useAccount()) return null;
  return <Link className="button" href={`/write/?at=${place}`}>Add a visit here</Link>;
}
