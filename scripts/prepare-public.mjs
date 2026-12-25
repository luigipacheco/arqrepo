// Puts the files the browser fetches directly into public/: the photos from
// content/, and MapLibre's worker, which has to be a file of its own.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

mkdirSync("public/maplibre", { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  cpSync(`node_modules/maplibre-gl/dist/${file}`, `public/maplibre/${file}`);
}
rmSync("public/content", { recursive: true, force: true });
if (existsSync("content")) {
  cpSync("content", "public/content", { recursive: true, filter: (path) => !/\.(json|md)$|\.gitkeep$/.test(path) });
}
