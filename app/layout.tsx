import "@fontsource/archivo-black";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import SiteNav from "@/components/site-nav";
import { REPO, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL ? new URL(`${process.env.SITE_URL}/`) : undefined,
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_TAGLINE,
};
export const viewport: Viewport = { themeColor: "#d9ff00" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link className="brand" href="/">{SITE_NAME}</Link>
          <SiteNav />
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          Photos and notes belong to the people credited. The whole site is <a href={`https://github.com/${REPO}`}>a repository on GitHub</a>. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
        </footer>
      </body>
    </html>
  );
}
