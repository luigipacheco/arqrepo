import type { MetadataRoute } from "next";
import { asset, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const dynamic = "force-static";

// Lets you add the site to a phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME, short_name: SITE_NAME, description: SITE_TAGLINE,
    start_url: asset("/"), display: "standalone", background_color: "#ffffff", theme_color: "#d9ff00",
    icons: [{ src: asset("/icon.svg"), sizes: "any", type: "image/svg+xml" }],
  };
}
