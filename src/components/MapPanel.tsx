import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import { useRobotStore } from '@/store/useRobotStore';
import 'leaflet/dist/leaflet.css';

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  const last = useRef<[number, number] | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = [lat, lng];
    if (!prev) {
      map.setView([lat, lng], map.getZoom(), { animate: false });
      return;
    }
    if (Math.abs(prev[0] - lat) + Math.abs(prev[1] - lng) > 0.00005) {
      map.panTo([lat, lng], { animate: false });
    }
  }, [lat, lng, map]);
  return null;
}

export default function MapPanel() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const phoneLat = useRobotStore((state) => state.phoneLocation?.lat ?? null);
  const phoneLng = useRobotStore((state) => state.phoneLocation?.lng ?? null);
  if (lat == null || lng == null) return null;

  return (
    <MapContainer
      center={[lat, lng]}
      zoom={16}
      zoomControl={false}
      scrollWheelZoom={false}
      zoomAnimation={false}
      fadeAnimation={false}
      markerZoomAnimation={false}
      attributionControl
      className="h-full w-full bg-[#101113]"
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; OSM &copy; CARTO'
      />
      <CircleMarker
        center={[lat, lng]}
        radius={7}
        pathOptions={{ color: '#3DDC84', fillColor: '#3DDC84', fillOpacity: 0.95, weight: 1 }}
      />
      {phoneLat != null && phoneLng != null ? (
        <CircleMarker
          center={[phoneLat, phoneLng]}
          radius={6}
          pathOptions={{ color: '#3478F6', fillColor: '#3478F6', fillOpacity: 0.9, weight: 1 }}
        />
      ) : null}
      <Recenter lat={lat} lng={lng} />
    </MapContainer>
  );
}
