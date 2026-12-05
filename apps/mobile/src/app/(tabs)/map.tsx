import React, { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MapScreen } from '../../screens/MapScreen';
import { useMapViewModel } from '../../viewmodels/useMapViewModel';
import { useLocationViewModel } from '../../viewmodels/useLocationViewModel';

export default function MapRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ focus?: string | string[]; speciesId?: string | string[] }>();
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const speciesId = Array.isArray(params.speciesId) ? params.speciesId[0] : params.speciesId;
  const {
    places,
    sections,
    filteredPlaces,
    zooPlaces,
    pathNodes,
    filter,
    selectedPlace,
    focusedSectionId,
    focusedPlaceId,
    focusNotFound,
    destinationPlaceId,
    destinationPlace,
    arrivedAtPlace,
    isLoading,
    isLoadingZooPlaces,
    error,
    retry,
    setFilter,
    selectPlace,
    clearSelection,
    focusPlace,
    focusSpecies,
    setDestination,
    dismissArrival,
    checkArrival,
  } = useMapViewModel();

  const { userPosition } = useLocationViewModel();

  useEffect(() => {
    if (speciesId) focusSpecies(speciesId);
    else if (focus) focusPlace(focus);
  }, [focus, focusPlace, focusSpecies, speciesId]);

  useEffect(() => {
    if (userPosition) {
      checkArrival(userPosition.lat, userPosition.lon);
    }
  }, [userPosition, checkArrival]);

  const handleToggleDestination = (id: string) => {
    setDestination(destinationPlaceId === id ? null : id);
  };

  return (
    <MapScreen
      sections={sections}
      places={places}
      filteredPlaces={filteredPlaces}
      zooPlaces={zooPlaces}
      pathNodes={pathNodes}
      filter={filter}
      selectedPlace={selectedPlace}
      focusedSectionId={focusedSectionId}
      focusedPlaceId={focusedPlaceId}
      focusNotFound={focusNotFound}
      isLoading={isLoading}
      isLoadingZooPlaces={isLoadingZooPlaces}
      error={error}
      onFilterChange={setFilter}
      onSelectPlace={selectPlace}
      onCloseDetail={clearSelection}
      onRetry={retry}
      onSearchPress={() =>
        router.push({
          pathname: '/search',
          params: { selectForTour: 'true', returnTo: 'map' },
        })
      }
      userPosition={userPosition}
      destinationPlace={destinationPlace}
      arrivedAtPlace={arrivedAtPlace}
      onToggleDestination={handleToggleDestination}
      onDismissArrival={dismissArrival}
    />
  );
}
