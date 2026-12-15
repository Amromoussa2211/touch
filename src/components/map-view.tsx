"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Map as LeafletMap } from "leaflet";

export type MapPin = {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  rating: number;
  priceLabel: string;
  area: string;
};

/**
 * A real map (OpenStreetMap tiles) with one pin per salon in the country you are looking at.
 * The map is rebuilt when the country changes, and torn down on unmount.
 */
export function MapView({ pins, center, zoom }: { pins: MapPin[]; center: [number, number]; zoom: number }) {
  const router = useRouter();
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !holder.current) return;

      const instance = L.map(holder.current, {
        center,
        zoom,
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: false,
      });
      map.current = instance;

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(instance);

      // a small, clean brand pin: fixed size, does not grow with zoom
      const icon = L.divIcon({
        className: "touch-pin",
        html: `<span class="touch-pin-dot"><i></i></span>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        popupAnchor: [0, -12],
      });

      const markers = pins.map((pin) =>
        L.marker([pin.lat, pin.lng], { icon })
          .addTo(instance)
          // a tap on a pin opens that salon: the popup names it, the tap goes there
          .on("click", () => router.push(`/salon/${pin.slug}`))
          .bindPopup(
            `<div style="font-family:inherit;direction:rtl;text-align:right;min-width:140px">
               <b style="font-size:12px">${pin.name}</b>
               <div style="font-size:10px;color:#6B5158;margin-top:2px">${pin.area} · ★ ${pin.rating.toFixed(1)}</div>
               <div style="font-size:11px;color:#9E4457;font-weight:700;margin-top:3px">من ${pin.priceLabel}</div>
             </div>`,
          ),
      );

      if (pins.length > 1) {
        instance.fitBounds(pins.map((p) => [p.lat, p.lng] as [number, number]), { padding: [44, 44], maxZoom: 13 });
      }

      // two salons a few streets apart would sit on top of each other: shift their anchors, not their coordinates
      const placed: { x: number; y: number }[] = [];
      markers.forEach((marker, i) => {
        const p = instance.latLngToContainerPoint(marker.getLatLng());
        const near = placed.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 24).length;
        placed.push(p);
        if (near > 0) {
          const angle = (i * 137.5 * Math.PI) / 180;
          const dx = Math.round(Math.cos(angle) * 22 * near);
          const dy = Math.round(Math.sin(angle) * 22 * near);
          marker.setIcon(
            L.divIcon({
              className: "touch-pin",
              html: `<span class="touch-pin-dot"><i></i></span>`,
              iconSize: [16, 16],
              iconAnchor: [8 - dx, 8 - dy],
              popupAnchor: [dx, -12 - dy],
            }),
          );
        }
      });
    })();

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [pins, center, zoom, router]);

  return <div ref={holder} className="h-full w-full" />;
}
