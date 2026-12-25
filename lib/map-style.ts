import type { StyleSpecification } from "maplibre-gl";

// A figure-ground map, the way architects draw a city: buildings in solid
// black, everything else quiet. Tiles are OpenFreeMap (OpenStreetMap data).
const INK = "#000000";
const PAPER = "#f4f4f1";
const WATER = "#dcdcd6";
const HAIRLINE = "#c9c9c2";
const FONT = ["Noto Sans Bold"];
const NAME = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]] as never;

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    city: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": PAPER } },
    { id: "water", type: "fill", source: "city", "source-layer": "water", paint: { "fill-color": WATER } },
    { id: "rivers", type: "line", source: "city", "source-layer": "waterway", minzoom: 9, paint: { "line-color": WATER, "line-width": 2 } },
    {
      id: "streets", type: "line", source: "city", "source-layer": "transportation", minzoom: 6,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "pedestrian"]]] as never,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["interpolate", ["linear"], ["zoom"], 12, HAIRLINE, 15, "#ffffff"] as never,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 6, 0.4, 13, 1.2, 18, 14] as never,
      },
    },
    {
      id: "rail", type: "line", source: "city", "source-layer": "transportation", minzoom: 12,
      filter: ["==", ["get", "class"], "rail"] as never,
      paint: { "line-color": INK, "line-width": 1, "line-dasharray": [4, 3] },
    },
    {
      id: "buildings", type: "fill", source: "city", "source-layer": "building", minzoom: 13,
      paint: { "fill-color": INK, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.55, 14.5, 1] as never },
    },
    {
      id: "borders", type: "line", source: "city", "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]] as never,
      paint: { "line-color": INK, "line-width": 0.8 },
    },
    {
      id: "street-names", type: "symbol", source: "city", "source-layer": "transportation_name", minzoom: 15,
      layout: { "symbol-placement": "line", "text-field": NAME, "text-font": FONT, "text-size": 11 },
      paint: { "text-color": INK, "text-halo-color": "#ffffff", "text-halo-width": 2 },
    },
    {
      id: "town-names", type: "symbol", source: "city", "source-layer": "place", maxzoom: 14,
      filter: ["in", ["get", "class"], ["literal", ["city", "town"]]] as never,
      layout: { "text-field": NAME, "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10, 12, 16] as never },
      paint: { "text-color": INK, "text-halo-color": PAPER, "text-halo-width": 2 },
    },
    {
      id: "country-names", type: "symbol", source: "city", "source-layer": "place", maxzoom: 6,
      filter: ["==", ["get", "class"], "country"] as never,
      layout: { "text-field": NAME, "text-font": FONT, "text-size": 11, "text-transform": "uppercase", "text-letter-spacing": 0.08 },
      paint: { "text-color": "#6e6e6e", "text-halo-color": PAPER, "text-halo-width": 2 },
    },
  ],
};
