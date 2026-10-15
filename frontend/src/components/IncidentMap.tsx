import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import {
  MIRANDA_BOUNDS,
  MIRANDA_CENTER,
} from "../pages/mirandaMap";

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

export type IncidentMapMarker = {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
};

type IncidentMapViewProps = {
  mode: "view";
  markers: IncidentMapMarker[];
  linkState?: { from?: "home" };
  className?: string;
};

type IncidentMapPickProps = {
  mode: "pick";
  selected: { latitude: number; longitude: number } | null;
  onPick: (latitude: number, longitude: number) => void;
  className?: string;
};

export type IncidentMapProps = IncidentMapViewProps | IncidentMapPickProps;

function MapClickHandler({
  onPick,
}: {
  onPick: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function InvalidateSizeOnMount() {
  const map = useMap();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      map.invalidateSize();
    });
    return () => cancelAnimationFrame(frame);
  }, [map]);
  return null;
}

export function IncidentMap(props: IncidentMapProps) {
  const className =
    props.className ?? "h-80 w-full rounded-md border border-[var(--border)]";
  const selected =
    props.mode === "pick" && props.selected
      ? ([props.selected.latitude, props.selected.longitude] as [number, number])
      : null;

  return (
    <div
      className={`isolate z-0 ${className}`}
      data-testid="incident-map"
    >
      <MapContainer
        center={MIRANDA_CENTER}
        zoom={14}
        minZoom={12}
        maxZoom={18}
        maxBounds={MIRANDA_BOUNDS}
        maxBoundsViscosity={1}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <InvalidateSizeOnMount />
        {props.mode === "pick" && <MapClickHandler onPick={props.onPick} />}
        {props.mode === "view" &&
          props.markers.map((marker) => (
            <Marker
              key={marker.id}
              position={[marker.latitude, marker.longitude]}
            >
              <Popup>
                <Link to={`/incidents/${marker.id}`} state={props.linkState}>
                  {marker.title}
                </Link>
              </Popup>
            </Marker>
          ))}
        {props.mode === "pick" && selected && <Marker position={selected} />}
      </MapContainer>
    </div>
  );
}
