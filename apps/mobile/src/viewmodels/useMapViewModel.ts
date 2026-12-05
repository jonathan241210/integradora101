import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import { MapFilter, MapPlace, MapSection, PathNode, ZooPlace } from '../models';
import { MapRepository, createMapRepository } from '../repositories';
import { haversineMeters } from '../utils/haversine';
import { geoTransform } from '../utils/geoTransform';
import {
  ARRIVAL_RADIUS_METERS,
  SVG_HEIGHT,
  SVG_WIDTH,
} from '../constants/zoo';
import { SVG_UNIT_TO_METERS } from '../constants/zooPaths';
import { getVisibleMapPlaces, isVisibleMapPlace, mapPlaceMatchesFilter, toZooPlaceMarker, withCanonicalFoodAnchor } from './useMapMarkers';

const defaultRepository = createMapRepository();

export async function getSearchMapPlaces(repository: MapRepository = defaultRepository) {
  const [places, zooPlaces] = await Promise.all([
    repository.getPlaces(),
    repository.getZooPlaces().catch(() => []),
  ]);
  return getVisibleMapPlaces(places, zooPlaces);
}

function findMapPlace(id: string | null, places: MapPlace[], zooPlaces: ZooPlace[]) {
  const place = places.find((item) => item.id === id);
  if (place) return isVisibleMapPlace(place) ? withCanonicalFoodAnchor(place) : null;
  const zooPlace = zooPlaces.find((item) => `zoo-place-${item.id}` === id);
  return zooPlace ? toZooPlaceMarker(zooPlace) : null;
}

export function useMapViewModel(repository: MapRepository = defaultRepository) {
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [sections, setSections] = useState<MapSection[]>([]);
  const [zooPlaces, setZooPlaces] = useState<ZooPlace[]>([]);
  const [pathNodes, setPathNodes] = useState<PathNode[]>([]);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [focusedPlaceId, setFocusedPlaceId] = useState<string | null>(null);
  const [focusedSpeciesId, setFocusedSpeciesId] = useState<string | null>(null);
  const [destinationPlaceId, setDestinationPlaceId] = useState<string | null>(null);
  const [arrivedAtPlace, setArrivedAtPlace] = useState<MapPlace | null>(null);
  const [dismissedArrivalPlaceId, setDismissedArrivalPlaceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingZooPlaces, setIsLoadingZooPlaces] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadRevision = useRef(0);

  const load = useCallback(async () => {
    const revision = ++loadRevision.current;
    const isCurrent = () => revision === loadRevision.current;
    let placesRevalidated = false;
    let zooPlacesRevalidated = false;
    setIsLoading(true);
    setIsLoadingZooPlaces(true);
    setError(null);
    const loadPlaces = repository.getPlaces((updated) => {
      placesRevalidated = true;
      if (isCurrent()) setPlaces(updated);
    }).then((loaded) => {
      if (isCurrent() && !placesRevalidated) setPlaces(loaded);
    });
    const loadSections = repository.getSections().then((loaded) => {
      if (isCurrent()) setSections(loaded);
    });
    const loadZooPlaces = repository.getZooPlaces((updated) => {
      zooPlacesRevalidated = true;
      if (isCurrent()) setZooPlaces(updated);
    }).catch(() => []).then((loaded) => {
      if (!isCurrent()) return;
      if (!zooPlacesRevalidated) setZooPlaces(loaded);
      setIsLoadingZooPlaces(false);
    });
    const loadPathNodes = repository.getPathNodes().catch(() => []).then((loaded) => {
      if (isCurrent()) setPathNodes(loaded);
    });
    const loadBase = Promise.all([loadPlaces, loadSections]).catch((loadError: unknown) => {
      if (!isCurrent()) return;
      console.error('Error loading map data:', loadError);
      setError('No se pudo cargar el mapa. Intenta de nuevo.');
    }).finally(() => {
      if (isCurrent()) setIsLoading(false);
    });
    await Promise.all([loadBase, loadZooPlaces, loadPathNodes]);
  }, [repository]);

  useEffect(() => {
    void load();
    return () => { loadRevision.current += 1; };
  }, [load]);

  const placesByFilter = useMemo(() => {
    const visible = places.filter(isVisibleMapPlace);
    return {
      all: visible,
      animal: visible.filter((place) => mapPlaceMatchesFilter(place, 'animal')),
      service: visible.filter((place) => mapPlaceMatchesFilter(place, 'service')),
    };
  }, [places]);
  const filteredPlaces = placesByFilter[filter];

  const speciesPlace = useMemo(() => focusedSpeciesId ? places.find((place) => isVisibleMapPlace(place)
    && place.kind === 'animal'
    && (place.animals?.some((animal) => animal.speciesId === focusedSpeciesId && animal.canReceiveVisits === true)
      || (!/^\d+$/.test(focusedSpeciesId) && place.id === focusedSpeciesId))) : undefined,
  [focusedSpeciesId, places]);
  const effectiveFocus = speciesPlace?.id ?? focusedPlaceId;
  const selectedPlace = useMemo(() => {
    const place = findMapPlace(selectedPlaceId ?? effectiveFocus, filteredPlaces, zooPlaces);
    return place && mapPlaceMatchesFilter(place, filter) ? place : null;
  }, [effectiveFocus, filter, filteredPlaces, selectedPlaceId, zooPlaces]);

  const destinationPlace = useMemo(
    () => findMapPlace(destinationPlaceId, places, zooPlaces),
    [destinationPlaceId, places, zooPlaces],
  );

  const focusedMarker = useMemo(
    () => findMapPlace(effectiveFocus, places, zooPlaces),
    [effectiveFocus, places, zooPlaces],
  );
  const focusedSectionId = focusedMarker?.sectionId ?? null;

  const focusNotFound = Boolean(
    !isLoading && ((focusedSpeciesId && !speciesPlace)
      || (focusedPlaceId
        && !(isLoadingZooPlaces && focusedPlaceId.startsWith('zoo-place-'))
        && !focusedMarker)),
  );

  const selectPlace = useCallback((id: string) => {
    setFocusedPlaceId(null);
    setFocusedSpeciesId(null);
    setSelectedPlaceId(id);
    setDismissedArrivalPlaceId(null);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedPlaceId(null);
    setFocusedPlaceId(null);
    setFocusedSpeciesId(null);
  }, []);

  const focusPlace = useCallback((id: string | null) => {
    setFocusedPlaceId(id);
    setFocusedSpeciesId(null);
    setSelectedPlaceId(id);
    if (id) setFilter('all');
  }, []);

  const focusSpecies = useCallback((id: string) => {
    setFocusedSpeciesId(id);
    setFocusedPlaceId(null);
    setSelectedPlaceId(null);
    setFilter((current) => current === 'service' ? 'animal' : current);
  }, []);

  const setDestination = useCallback((id: string | null) => {
    setDestinationPlaceId(id);
    setDismissedArrivalPlaceId(null);
  }, []);

  const dismissArrival = useCallback(() => {
    if (arrivedAtPlace) {
      setDismissedArrivalPlaceId(arrivedAtPlace.id);
    }
    setArrivedAtPlace(null);
    setDestinationPlaceId(null);
  }, [arrivedAtPlace]);

  const checkArrival = useCallback(
    (userLat: number, userLon: number) => {
      const target = destinationPlace ?? selectedPlace;
      if (!target) {
        return;
      }

      if (dismissedArrivalPlaceId === target.id) {
        return;
      }

      let distance = 999999;
      if (target.gpsLat !== undefined && target.gpsLon !== undefined) {
        distance = haversineMeters(
          userLat,
          userLon,
          target.gpsLat,
          target.gpsLon,
        );
      }

      // Medición en espacio SVG para asegurar detección en el plano
      const { svgX: userSvgX, svgY: userSvgY } = geoTransform(userLat, userLon);
      const targetSvgX = target.mapX * SVG_WIDTH;
      const targetSvgY = target.mapY * SVG_HEIGHT;
      const svgDistance =
        Math.hypot(userSvgX - targetSvgX, userSvgY - targetSvgY) * SVG_UNIT_TO_METERS;

      const effectiveDistance = Math.min(distance, svgDistance);

      if (effectiveDistance <= ARRIVAL_RADIUS_METERS) {
        setArrivedAtPlace(target);
        setDestinationPlaceId(null);
        try {
          Vibration.vibrate([0, 150, 80, 150]);
        } catch {
          // Si el dispositivo no tiene soporte de vibración, continúa normalmente
        }
      }
    },
    [destinationPlace, selectedPlace, dismissedArrivalPlaceId],
  );

  return {
    places,
    sections,
    zooPlaces,
    pathNodes,
    filteredPlaces,
    filter,
    selectedPlace,
    focusedPlaceId: effectiveFocus,
    focusedSectionId,
    focusNotFound,
    destinationPlaceId,
    destinationPlace,
    arrivedAtPlace,
    isLoading,
    isLoadingZooPlaces,
    error,
    retry: load,
    setFilter,
    selectPlace,
    clearSelection,
    focusPlace,
    focusSpecies,
    setDestination,
    dismissArrival,
    checkArrival,
  };
}
