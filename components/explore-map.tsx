"use client";
import { LngLatBounds, type GeoJSONSource, type Map as MapLibreMap } from "maplibre-gl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createMap, pinImage } from "./map-base";

export interface MapPoint { slug: string; name: string; architect: string; city: string; lat: number; lng: number; thumb: string | null }

export default function ExploreMap({ points }: { points: MapPoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<MapPoint | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setSelected(null);
    const bounds = new LngLatBounds();
    points.forEach((p) => bounds.extend([p.lng, p.lat]));
    const map: MapLibreMap | null = createMap(box.current!, {
      cooperativeGestures: true,
      ...(points.length ? { bounds, fitBoundsOptions: { padding: 60, maxZoom: 14.5 } } : {}),
    });
    if (!map) {
      setBroken(true);
      return;
    }
    map.on("style.load", () => {
      map.addImage("pin", pinImage("#d9ff00", 18), { pixelRatio: 2 });
      map.addImage("cluster", pinImage("#000000", 30), { pixelRatio: 2 });
      map.addSource("places", {
        type: "geojson", cluster: true, clusterRadius: 36, clusterMaxZoom: 13,
        data: {
          type: "FeatureCollection",
          features: points.map((p, index) => ({
            type: "Feature", properties: { index }, geometry: { type: "Point", coordinates: [p.lng, p.lat] },
          })),
        },
      });
      const overlap = { "icon-allow-overlap": true, "icon-ignore-placement": true } as const;
      map.addLayer({ id: "pins", type: "symbol", source: "places", filter: ["!", ["has", "point_count"]], layout: { "icon-image": "pin", ...overlap } });
      map.addLayer({ id: "clusters", type: "symbol", source: "places", filter: ["has", "point_count"], layout: { "icon-image": "cluster", ...overlap } });
      map.addLayer({
        id: "cluster-counts", type: "symbol", source: "places", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-offset": [-0.1, -0.1], "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": "#d9ff00" },
      });
    });
    map.on("click", async (event) => {
      if (!map.getLayer("pins")) return;
      const { x, y } = event.point;
      const [hit] = map.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ["pins", "clusters"] });
      if (!hit) return setSelected(null);
      if (hit.layer.id === "pins") return setSelected(points[hit.properties.index]);
      const zoom = await (map.getSource("places") as GeoJSONSource).getClusterExpansionZoom(hit.properties.cluster_id);
      map.easeTo({ center: event.lngLat, zoom: zoom + 0.3 });
    });
    for (const layer of ["pins", "clusters"]) {
      map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
    }
    return () => map.remove();
  }, [points]);

  return (
    <section className="map-frame map-explore" aria-label="Map of documented places">
      <div ref={box} className="map-canvas" />
      {broken && <p className="map-note">The map needs WebGL, which this browser has switched off. Every place is in the list below.</p>}
      {selected && (
        <div className="map-card">
          <Link href={`/places/${selected.slug}`}>
            {selected.thumb && <img src={selected.thumb} alt="" />}
            <span><strong>{selected.name}</strong><small>{[selected.architect, selected.city].filter(Boolean).join(", ")}</small></span>
          </Link>
          <button type="button" onClick={() => setSelected(null)} aria-label="Close">×</button>
        </div>
      )}
    </section>
  );
}
