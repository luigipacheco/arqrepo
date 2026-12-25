import type { NextConfig } from "next";

// BASE_PATH is "/arqrepo" on github.io and empty on a domain of its own. The
// Pages workflow works it out.
const basePath = process.env.BASE_PATH || "";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Lets a phone on the same Wi-Fi open the dev server.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
};

export default config;
