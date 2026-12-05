import { useMemo } from 'react';
import { FOOD_SERVICE_MAP_ANCHOR, FOOD_SERVICE_MAP_ID, isPointInSvgContour, SVG_HEIGHT, SVG_WIDTH } from '../constants/zoo';
import type { MapFilter, MapPlace, ZooPlace } from '../models';

const visitorServiceTypes = new Set(['servicios', 'restroom', 'food', 'ticketing']);

function isEntrance(name: string): boolean {
  return /^(entrada|boletaje)\b/i.test(name.trim());
}

function isRestroom(name: string): boolean {
  return /^baños\b/i.test(name.trim());
}

export function withCanonicalFoodAnchor(place: MapPlace): MapPlace {
  if (place.id !== FOOD_SERVICE_MAP_ID) return place;
  return { ...place, ...FOOD_SERVICE_MAP_ANCHOR };
}

function hasMapCoordinates(place: ZooPlace): place is ZooPlace & { mapX: number; mapY: number } {
  return place.mapX != null && place.mapY != null
    && isPointInSvgContour(place.mapX * SVG_WIDTH, place.mapY * SVG_HEIGHT);
}

export function isVisibleMapPlace(place: MapPlace): boolean {
  // Los recintos de la API usan IDs numéricos y pueden venir de una caché anterior.
  return place.visible && (!/^\d+$/.test(place.id) || isPointInSvgContour(place.mapX * SVG_WIDTH, place.mapY * SVG_HEIGHT));
}

export function toZooPlaceMarker(place: ZooPlace): MapPlace | null {
  if (!place.isVisible || !hasMapCoordinates(place)) return null;
  return {
    id: `zoo-place-${place.id}`,
    name: place.name,
    kind: 'zoo_place',
    isVisitorService: visitorServiceTypes.has(place.placeType) || place.svgId === FOOD_SERVICE_MAP_ANCHOR.svgId
      || isEntrance(place.name) || isRestroom(place.name),
    sectionId: place.svgId ?? `zoo-place-${place.id}`,
    description: place.description || place.placeType,
    mapX: place.mapX,
    mapY: place.mapY,
    visible: true,
    gpsLat: place.gpsLat ?? undefined,
    gpsLon: place.gpsLon ?? undefined,
    svgId: place.svgId ?? undefined,
  };
}

function getMarkerHitWidths(places: MapPlace[]) {
  const maxHitWidth = 0.065;
  const widths = new Map<string, number>();
  for (const place of places) {
    let width = maxHitWidth;
    for (const neighbor of places) {
      if (neighbor === place) continue;
      const horizontalDistance = Math.abs(neighbor.mapX - place.mapX);
      const verticalDistance = Math.abs(neighbor.mapY - place.mapY) * SVG_HEIGHT / SVG_WIDTH;
      // Los botones cuadrados de puntos cercanos no deben invadir el centro del vecino.
      const distance = Math.max(horizontalDistance, verticalDistance);
      if (distance > 0) width = Math.min(width, distance);
    }
    widths.set(place.id, width);
  }
  return widths;
}

export function mapPlaceMatchesFilter(place: MapPlace, filter: MapFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'animal') return place.kind === 'animal';
  return place.kind === 'service' || place.kind === 'entrance' || place.isVisitorService === true;
}

export function getVisibleMapPlaces(places: MapPlace[], zooPlaces: ZooPlace[]): MapPlace[] {
  const zooPlaceMarkers = zooPlaces.map(toZooPlaceMarker).filter((place) => place !== null);
  const hasFoodMarker = zooPlaceMarkers.some((place) => place.svgId === FOOD_SERVICE_MAP_ANCHOR.svgId);
  const alternatives = zooPlaces.filter((place) => place.isVisible && hasMapCoordinates(place));
  const hasRestrooms = alternatives.some((place) => place.placeType === 'restroom' || isRestroom(place.name));
  const hasEntrance = alternatives.some((place) => place.placeType === 'ticketing' || isEntrance(place.name));
  const visiblePlaces = places.filter((place) => {
    if (!isVisibleMapPlace(place)) return false;
    if (place.id === FOOD_SERVICE_MAP_ID) return !hasFoodMarker;
    if (place.id === 'restrooms') return !hasRestrooms;
    if (place.id === 'main-entrance') return !hasEntrance;
    return true;
  }).map(withCanonicalFoodAnchor);

  return [...visiblePlaces, ...zooPlaceMarkers];
}

export function useMapMarkers(places: MapPlace[], zooPlaces: ZooPlace[], filter: MapFilter) {
  const markers = useMemo(() => {
    const all = getVisibleMapPlaces(places, zooPlaces);
    const animal = all.filter((place) => mapPlaceMatchesFilter(place, 'animal'));
    const service = all.filter((place) => mapPlaceMatchesFilter(place, 'service'));
    return {
      all: { allMapPins: all, hitWidths: getMarkerHitWidths(all) },
      animal: { allMapPins: animal, hitWidths: getMarkerHitWidths(animal) },
      service: { allMapPins: service, hitWidths: getMarkerHitWidths(service) },
    };
  }, [places, zooPlaces]);
  return markers[filter];
}
