"use client";
import { AttributionControl, Map as MapLibreMap, NavigationControl, setWorkerUrl, type MapOptions } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_STYLE } from "@/lib/map-style";
import { asset } from "@/lib/site";

let ready = false;

/** Returns null when the device has no WebGL, so the page still works without a map. */
export function createMap(container: HTMLElement, options: Partial<MapOptions>): MapLibreMap | null {
  if (!ready) {
    setWorkerUrl(new URL(asset("/maplibre/maplibre-gl-worker.mjs"), window.location.origin).href);
    ready = true;
  }
  try {
    const map = new MapLibreMap({
      container, style: MAP_STYLE, attributionControl: false, dragRotate: false, pitchWithRotate: false,
      center: [5, 30], zoom: 1.2, ...options,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: true }));
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    return map;
  } catch (error) {
    console.error("The map could not start", error);
    return null;
  }
}

/** A square pin with a hard shadow, drawn at 2x. */
export function pinImage(fill: string, size: number): ImageData {
  const canvas = document.createElement("canvas");
  const s = size * 2;
  canvas.width = canvas.height = s + 8;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#000000";
  c.fillRect(8, 8, s, s);
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, s + 2, s + 2);
  c.fillStyle = "#000000";
  c.fillRect(0, 0, s, s);
  c.fillStyle = fill;
  c.fillRect(5, 5, s - 10, s - 10);
  return c.getImageData(0, 0, canvas.width, canvas.height);
}
