import { useEffect, useState } from 'react';
import { FOOD_SERVICE_MAP_ID } from '../constants/zoo';
import type { MapPlace } from '../models';
import { createMapRepository, type MapRepository } from '../repositories';
import type { SearchPlaceResult } from '../screens/SearchScreen';
import { isVisibleMapPlace, toZooPlaceMarker } from './useMapMarkers';

const mapRepository = createMapRepository();

function mapPlaceToSearchResult(place: MapPlace): SearchPlaceResult {
  return {
    id: place.id,
    name: place.name,
    description: place.description,
    kind: place.kind,
    placeTypeLabel: place.kind === 'service' ? 'Servicio' : place.kind === 'entrance' ? 'Acceso' : 'Lugar',
  };
}

export function useSearchPlaces(repository: Pick<MapRepository, 'getPlaces' | 'getZooPlaces'> = mapRepository) {
  const [places, setPlaces] = useState<SearchPlaceResult[]>([]);

  useEffect(() => {
    let isActive = true;
    Promise.all([repository.getPlaces(), repository.getZooPlaces().catch(() => [])])
      .then(([mapPlaces, zooPlaces]) => {
        if (!isActive) return;
        const zooMarkers = zooPlaces
          .map(toZooPlaceMarker)
          .filter((place): place is MapPlace => place !== null)
          .map((place) => ({
            id: place.id,
            name: place.name,
            description: place.description,
            kind: place.kind,
            placeTypeLabel: place.isVisitorService ? 'Servicio' : 'Lugar',
          }));
        const hasFoodMarker = zooMarkers.some((place) => place.id === `zoo-place-17` || place.name === 'Establecimientos de comida');
        const basePlaces = mapPlaces
          .filter((place) => {
            if (!isVisibleMapPlace(place)) return false;
            if (place.id === FOOD_SERVICE_MAP_ID) return !hasFoodMarker;
            return zooPlaces.length === 0 || (place.id !== 'restrooms' && place.id !== 'main-entrance');
          })
          .map(mapPlaceToSearchResult);
        const deduped = new Map<string, SearchPlaceResult>();
        for (const place of [...basePlaces, ...zooMarkers]) {
          deduped.set(place.id, place);
        }
        setPlaces(Array.from(deduped.values()));
      })
      .catch((error: unknown) => console.error('Error loading places:', error));
    return () => {
      isActive = false;
    };
  }, [repository]);

  return places;
}
