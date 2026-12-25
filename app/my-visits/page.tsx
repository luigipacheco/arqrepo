import type { Metadata } from "next";
import MyVisits from "@/components/my-visits";

export const metadata: Metadata = { title: "My visits", robots: { index: false } };

export default function Page() {
  return <MyVisits />;
}
