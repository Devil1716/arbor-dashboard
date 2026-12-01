import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

maplibregl.setWorkerUrl(workerUrl);


const OPENFREEMAP_DARK = 'https://tiles.openfreemap.org/styles/dark';
const FALLBACK: [number, number] = [77.5713, 12.9767];

interface GpsFollowMapProps {
  robotLocation: { lat: number; lng: number } | null;
  phoneLocation: { lat: number; lng: number } | null;
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

function markerElement(color: string, label: string): HTMLDivElement {
  const el = document.createElement('div');
  el.title = label;
  el.setAttribute('aria-label', label);
  el.style.width = '16px';
  el.style.height = '16px';
  el.style.borderRadius = '999px';
  el.style.background = color;
  el.style.border = '2px solid #fff';
  el.style.boxShadow = `0 0 10px ${color}`;
  return el;
}

export const GpsFollowMap: React.FC<GpsFollowMapProps> = ({ robotLocation, phoneLocation }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const robotMarkerRef = useRef<maplibregl.Marker | null>(null);
  const phoneMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lineId = 'follow-line';

  const distance = robotLocation && phoneLocation ? haversineMeters(robotLocation, phoneLocation) : null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const start = robotLocation
      ? ([robotLocation.lng, robotLocation.lat] as [number, number])
      : phoneLocation
        ? ([phoneLocation.lng, phoneLocation.lat] as [number, number])
        : FALLBACK;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OPENFREEMAP_DARK,
      center: start,
      zoom: 16.5,
      attributionControl: false,
    });
    const resize = () => map.resize();
    map.on('load', () => {
      resize();
      // Style load can reset the camera to the style default (world view).
      const current = robotLocation ?? phoneLocation;
      if (current) {
        map.jumpTo({ center: [current.lng, current.lat], zoom: 16.5 });
      }
    });
    const observer = new ResizeObserver(resize);
    observer.observe(containerRef.current);
    mapRef.current = map;

    return () => {
      observer.disconnect();
      robotMarkerRef.current?.remove();
      phoneMarkerRef.current?.remove();
      robotMarkerRef.current = null;
      phoneMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount once; marker updates happen in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const setOrMove = (
      markerRef: React.MutableRefObject<maplibregl.Marker | null>,
      location: { lat: number; lng: number } | null,
      color: string,
      label: string,
    ) => {
      if (!location) {
        markerRef.current?.remove();
        markerRef.current = null;
        return;
      }
      const lngLat: [number, number] = [location.lng, location.lat];
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ element: markerElement(color, label) })
          .setLngLat(lngLat)
          .addTo(map);
      } else {
        markerRef.current.setLngLat(lngLat);
      }
    };

    const apply = () => {
      setOrMove(robotMarkerRef, robotLocation, '#00d4e6', 'Robot');
      setOrMove(phoneMarkerRef, phoneLocation, '#f5c518', 'Phone');

      const coords: [number, number][] = [];
      if (robotLocation) coords.push([robotLocation.lng, robotLocation.lat]);
      if (phoneLocation) coords.push([phoneLocation.lng, phoneLocation.lat]);

      if (map.getSource(lineId)) {
        const source = map.getSource(lineId) as maplibregl.GeoJSONSource;
        source.setData({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: coords.length === 2 ? coords : [] },
        });
      } else if (coords.length === 2) {
        map.addSource(lineId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        });
        map.addLayer({
          id: lineId,
          type: 'line',
          source: lineId,
          paint: {
            'line-color': '#00d4e6',
            'line-width': 2,
            'line-dasharray': [2, 2],
            'line-opacity': 0.85,
          },
        });
      }

      if (coords.length === 2) {
        const bounds = new maplibregl.LngLatBounds(coords[0], coords[1]);
        map.fitBounds(bounds, { padding: 40, maxZoom: 17, duration: 0 });
      } else if (coords.length === 1) {
        map.jumpTo({ center: coords[0], zoom: 16.5 });
      }
      // If a style refresh reset the camera to the world view, force a street-level zoom.
      if (coords.length && map.getZoom() < 12) {
        map.jumpTo({ center: coords[0], zoom: 16.5 });
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once('load', apply);
    map.once('idle', apply);
  }, [robotLocation, phoneLocation]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
      <div ref={containerRef} className="h-56 w-full sm:h-64" />
      <div className="absolute top-3 left-3 z-10 rounded-lg bg-black/70 border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
        {distance === null ? 'Waiting for GPS fixes' : `${distance.toFixed(1)} m to phone`}
      </div>
      <div className="absolute bottom-2 right-2 z-10 text-[9px] text-white/70 bg-black/50 rounded px-1.5 py-0.5">
        OpenFreeMap
      </div>
    </div>
  );
};
