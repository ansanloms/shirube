import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Pin } from "../itinerary/timeline.ts";

const TILE_URL = "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer noopener">地理院タイル</a>';
const PANEL_OFFSET_REM = 25.5;
const EDGE_PADDING = 32;

const text = (tag: string, className: string, content: string): HTMLElement => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
};

const pinIcon = ({ pin, colorIndex }: Pin): L.DivIcon => {
  const element = text("span", "map-pin", String(pin));
  element.dataset.color = String(colorIndex);
  return L.divIcon({
    html: element,
    className: "map-pin-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
};

const popupContent = ({ pin, title, label, locationName }: Pin): HTMLElement => {
  const element = document.createElement("div");
  element.className = "map-popup";
  element.append(text("div", "map-popup-title", `${pin}. ${title}`), text("div", "", label));
  if (locationName !== undefined) {
    element.append(text("div", "map-popup-location", locationName));
  }
  return element;
};

const panelOffsetPx = (): number => {
  if (window.matchMedia("(min-width: 48rem)").matches) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return PANEL_OFFSET_REM * rem;
  }
  return 0;
};

const fitOptions = (): L.FitBoundsOptions => {
  const offsetPx = panelOffsetPx();
  if (offsetPx > 0) {
    return {
      paddingTopLeft: [offsetPx, EDGE_PADDING],
      paddingBottomRight: [EDGE_PADDING, EDGE_PADDING],
      maxZoom: 15,
    };
  }
  return { padding: [EDGE_PADDING, EDGE_PADDING], maxZoom: 15 };
};

export function MapView({
  pins,
  selected,
  selectedSeq,
  onSelect,
}: {
  pins: Pin[];
  selected: number | undefined;
  selectedSeq: number;
  onSelect: (pin: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | undefined>(undefined);
  const markersRef = useRef(new Map<number, L.Marker>());
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }
    const map = L.map(container, { zoomControl: false }).setView([36.5, 137.5], 5);
    L.tileLayer(TILE_URL, { minZoom: 2, maxZoom: 18, attribution: ATTRIBUTION }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map === undefined) {
      return;
    }
    const markers = markersRef.current;
    for (const pin of pins) {
      const marker = L.marker([pin.latitude, pin.longitude], {
        icon: pinIcon(pin),
        title: `地点 ${pin.pin}: ${pin.title}`,
      })
        .bindPopup(popupContent(pin), { autoPan: false })
        .on("click", () => onSelectRef.current(pin.pin))
        .addTo(map);
      markers.set(pin.pin, marker);
    }
    if (pins.length > 0) {
      map.fitBounds(
        L.latLngBounds(pins.map((pin): L.LatLngTuple => [pin.latitude, pin.longitude])),
        fitOptions(),
      );
    }
    return () => {
      for (const marker of markers.values()) {
        marker.remove();
      }
      markers.clear();
    };
  }, [pins]);

  useEffect(() => {
    const map = mapRef.current;
    for (const [pin, marker] of markersRef.current) {
      const element = marker.getElement()?.firstElementChild;
      if (element instanceof HTMLElement) {
        if (pin === selected) {
          element.dataset.selected = "true";
        } else {
          delete element.dataset.selected;
        }
      }
    }
    if (map === undefined || selected === undefined) {
      return;
    }
    const marker = markersRef.current.get(selected);
    if (marker !== undefined) {
      const latlng = marker.getLatLng();
      const offsetPx = panelOffsetPx();
      if (offsetPx > 0) {
        const zoom = map.getZoom();
        const point = map.project(latlng, zoom).subtract([offsetPx / 2, 0]);
        map.panTo(map.unproject(point, zoom));
      } else {
        map.panTo(latlng);
      }
      marker.openPopup();
    }
  }, [selected, selectedSeq, pins]);

  return <div ref={containerRef} className="map-view" role="region" aria-label="地図" />;
}
