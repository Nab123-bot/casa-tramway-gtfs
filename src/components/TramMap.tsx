import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import type { Route, RouteShape, Stop } from '../api/types';

interface TramMapProps {
  routes: Route[];
  stops: Stop[];
  shapes: RouteShape[];
  selectedStopId?: string;
  selectedRouteId?: string;
  onSelectStop: (stopId: string) => void;
}

const CASA_CENTER: [number, number] = [33.5731, -7.5898];

interface FitBoundsProps {
  shapes: RouteShape[];
  stops: Stop[];
  selectedRouteId?: string;
}

function FitBounds({ shapes, stops, selectedRouteId }: FitBoundsProps) {
  const map = useMap();

  useEffect(() => {
    const coords: [number, number][] = [];

    if (selectedRouteId && shapes.length > 0) {
      for (const shape of shapes) {
        for (const p of shape.points) {
          coords.push([p.lat, p.lon]);
        }
      }
    } else if (stops.length > 0) {
      for (const stop of stops) {
        coords.push([stop.lat, stop.lon]);
      }
    }

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
    } else {
      map.setView(CASA_CENTER, 12);
    }
  }, [map, shapes, stops, selectedRouteId]);

  return null;
}

export function TramMap({
  routes,
  stops,
  shapes,
  selectedStopId,
  selectedRouteId,
  onSelectStop,
}: TramMapProps) {
  const routesById = new Map(routes.map((r) => [r.id, r]));
  const activeRouteColor =
    selectedRouteId && routesById.get(selectedRouteId)
      ? routesById.get(selectedRouteId)!.color
      : '#0055A4';

  return (
    <div className="map-wrapper">
      <MapContainer center={CASA_CENTER} zoom={12} scrollWheelZoom className="tram-map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds shapes={shapes} stops={stops} selectedRouteId={selectedRouteId} />

        {shapes.map((shape, idx) => (
          <Polyline
            key={`${shape.routeId}-${shape.directionId}-${idx}`}
            positions={shape.points.map((p) => [p.lat, p.lon] as [number, number])}
            pathOptions={{
              color: routesById.get(shape.routeId)?.color ?? activeRouteColor,
              weight: 5,
              opacity: 0.85,
            }}
          />
        ))}

        {stops.map((stop) => {
          const isSelected = stop.id === selectedStopId;
          return (
            <CircleMarker
              key={stop.id}
              center={[stop.lat, stop.lon]}
              radius={isSelected ? 8 : 5}
              pathOptions={{
                color: isSelected ? '#111827' : activeRouteColor,
                fillColor: isSelected ? '#f59e0b' : '#ffffff',
                fillOpacity: 1,
                weight: isSelected ? 3 : 2,
              }}
              eventHandlers={{
                click: () => onSelectStop(stop.id),
              }}
            >
              <Popup>
                <strong>{stop.name}</strong>
                <br />
                Lignes : {stop.routeIds.join(', ') || '—'}
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
