import Link from "next/link";

export default function NotFound() {
  return <div className="panel empty"><h1>Not on the map</h1><p>This page doesn't exist, or the visit was taken down.</p><Link className="button primary" href="/">Back to the map</Link></div>;
}
