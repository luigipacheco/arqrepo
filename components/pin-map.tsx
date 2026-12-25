"use client";
import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { Position } from "@/lib/geo";
import { createMap } from "./map-base";

/** One pin. With onMove it can be dragged, or placed by tapping the map. */
export default function PinMap({ position, onMove, label }: { position: Position | null; onMove?: (to: Position) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const move = useRef(onMove);
  const [broken, setBroken] = useState(false);
  const editable = Boolean(onMove);
  useEffect(() => { move.current = onMove; });

  useEffect(() => {
    const instance = createMap(box.current!, { cooperativeGestures: true });
    if (!instance) {
      setBroken(true);
      return;
    }
    map.current = instance;
    const pin = document.createElement("div");
    pin.className = "pin";
    marker.current = new Marker({ element: pin, draggable: editable });
    marker.current.on("dragend", () => {
      const { lat, lng } = marker.current!.getLngLat().wrap();
      move.current?.({ lat, lng });
    });
    if (editable) {
      instance.on("click", (event) => {
        const { lat, lng } = event.lngLat.wrap();
        move.current?.({ lat, lng });
      });
    }
    return () => { instance.remove(); map.current = null; };
  }, [editable]);

  const lat = position?.lat;
  const lng = position?.lng;
  useEffect(() => {
    if (!map.current || !marker.current) return;
    if (lat === undefined || lng === undefined) {
      marker.current.remove();
      return;
    }
    const first = map.current.getZoom() < 10;
    marker.current.setLngLat([lng, lat]).addTo(map.current);
    if (first) map.current.jumpTo({ center: [lng, lat], zoom: 16 });
    else map.current.easeTo({ center: [lng, lat] });
  }, [lat, lng, editable]);

  return (
    <div className="map-frame map-pin" role="group" aria-label={label}>
      <div ref={box} className="map-canvas" />
      {broken && <p className="map-note">The map needs WebGL, which this browser has switched off.</p>}
    </div>
  );
}
