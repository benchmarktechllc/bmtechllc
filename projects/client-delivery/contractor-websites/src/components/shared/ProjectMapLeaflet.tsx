"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { divIcon, latLngBounds, marker, type Marker } from "leaflet";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import {
  NYC_CENTER,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  type LatLngTuple,
} from "@/lib/map";
import type { Project } from "@/lib/types";

export type TileEvent = "load" | "error";

export interface ProjectMapLeafletProps {
  projects: Project[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onTile: (kind: TileEvent) => void;
  reducedMotion: boolean;
  /** Changes when the map should pan to the selected pin (selection made from the list). */
  revealKey?: number | null;
}

/** Static markup only: selection state is set as attributes on the marker element. */
const PIN_ICON = divIcon({
  className: "group",
  html: '<span class="bg-accent border-bg group-data-[selected=true]:bg-fg group-data-[selected=true]:border-accent block size-7 border-2 outline-2 outline-transparent transition-transform group-data-[selected=true]:scale-125 group-data-[selected=true]:outline-accent motion-reduce:transition-none"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function hasCoords(p: Project): p is Project & { lat: number; lng: number } {
  return typeof p.lat === "number" && typeof p.lng === "number";
}

function Pins({
  projects,
  selectedId,
  onSelect,
  reducedMotion,
  revealKey,
}: Omit<ProjectMapLeafletProps, "onTile">) {
  const map = useMap();
  const markers = useRef(new Map<string, Marker>());
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const firstFit = useRef(true);

  useEffect(() => {
    onSelectRef.current = onSelect;
    selectedRef.current = selectedId;
  });

  // One marker per visible project; rebuilt whenever the visible set changes.
  useEffect(() => {
    const live = markers.current;
    for (const p of projects) {
      if (!hasCoords(p)) continue;
      const label = `${p.title}, ${p.borough ?? ""}`;
      const m = marker([p.lat, p.lng], {
        icon: PIN_ICON,
        keyboard: true,
        title: label,
      });
      m.on("click", () => onSelectRef.current(p.id));
      m.on("add", () => {
        const el = m.getElement();
        if (!el) return;
        el.setAttribute("data-pin-id", p.id);
        el.setAttribute("aria-label", label);
        el.setAttribute("data-selected", "false");
        el.setAttribute("aria-pressed", "false");
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectRef.current(p.id);
          }
        });
      });
      m.addTo(map);
      live.set(p.id, m);
    }
    return () => {
      for (const m of live.values()) m.remove();
      live.clear();
    };
  }, [projects, map]);

  // Selected pin: attribute for styling and assistive tech, raised above its neighbours.
  useEffect(() => {
    for (const [id, m] of markers.current) {
      const selected = id === selectedId;
      const el = m.getElement();
      el?.setAttribute("data-selected", String(selected));
      el?.setAttribute("aria-pressed", String(selected));
      m.setZIndexOffset(selected ? 1000 : 0);
    }
  }, [selectedId, projects]);

  // Frame the visible pins.
  useEffect(() => {
    const points: LatLngTuple[] = projects
      .filter(hasCoords)
      .map((p) => [p.lat, p.lng]);
    if (points.length === 0) return;
    map.fitBounds(latLngBounds(points), {
      maxZoom: 14,
      padding: [48, 48],
      animate: !reducedMotion && !firstFit.current,
    });
    firstFit.current = false;
  }, [projects, map, reducedMotion]);

  // Bring the selected pin to the centre when the list asked for it.
  useEffect(() => {
    if (revealKey == null) return;
    const target = projects.find((p) => p.id === selectedRef.current);
    if (!target || !hasCoords(target)) return;
    map.panTo([target.lat, target.lng], { animate: !reducedMotion });
  }, [revealKey, projects, map, reducedMotion]);

  return null;
}

export default function ProjectMapLeaflet({
  projects,
  selectedId,
  onSelect,
  onTile,
  reducedMotion,
  revealKey,
}: ProjectMapLeafletProps) {
  const onTileRef = useRef(onTile);
  useEffect(() => {
    onTileRef.current = onTile;
  });
  return (
    <MapContainer
      center={NYC_CENTER}
      zoom={10}
      scrollWheelZoom={false}
      zoomAnimation={!reducedMotion}
      fadeAnimation={!reducedMotion}
      markerZoomAnimation={!reducedMotion}
      className="h-full w-full"
    >
      <TileLayer
        url={OSM_TILE_URL}
        attribution={OSM_ATTRIBUTION}
        eventHandlers={{
          tileload: () => onTileRef.current("load"),
          tileerror: () => onTileRef.current("error"),
        }}
      />
      <Pins
        projects={projects}
        selectedId={selectedId}
        onSelect={onSelect}
        reducedMotion={reducedMotion}
        revealKey={revealKey}
      />
    </MapContainer>
  );
}
