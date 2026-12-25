import type { Metadata } from "next";
import { Suspense } from "react";
import VisitForm from "@/components/visit-form";

export const metadata: Metadata = { title: "Add a visit", robots: { index: false } };

export default function Write() {
  return <Suspense><VisitForm /></Suspense>;
}
