import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScreenContainer, TitledLoading, VisitorDataGate } from '../../components/ui';
import { CollectionScreen } from '../../screens/CollectionScreen';
import { refreshAnimalCatalog, useAnimalCatalog } from '../../viewmodels/useAnimalViewModel';
import { useUserViewModel } from '../../viewmodels/useUserViewModel';
import { useVisitorProgress, mergeDiscoveredSpecies, countsFromCollection } from '../../viewmodels/useVisitorProgress';
import { useNetworkStatus } from '../../viewmodels/useNetworkStatus';

export default function CollectionRoute() {
  const router = useRouter();
  const { user, error, status, refresh } = useUserViewModel();
  const progress = useVisitorProgress();
  const { isOffline } = useNetworkStatus();
  const animals = useAnimalCatalog();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const refreshInProgress = useRef(false);

  const refreshCollection = async () => {
    if (refreshInProgress.current) return;
    refreshInProgress.current = true;
    setRefreshing(true);
    setRefreshError(null);
    const [catalogResult] = await Promise.allSettled([refreshAnimalCatalog(), progress.refresh()]);
    if (catalogResult.status === 'rejected') setRefreshError('No se pudo actualizar el catálogo.');
    refreshInProgress.current = false;
    setRefreshing(false);
  };

  if (status === 'guest' || status === 'error') {
    return (
      <VisitorDataGate
        title="Mi Colección"
        status={status}
        error={error}
        onLogin={() => router.replace('/login')}
        onRetry={refresh}
      >
        {null}
      </VisitorDataGate>
    );
  }

  if (progress.loading && !progress.snapshot) {
    return (
      <ScreenContainer scroll={false}>
        <TitledLoading title="Mi Colección" message="Cargando colección…" />
      </ScreenContainer>
    );
  }

  const live = progress.snapshot;
  const shownAnimals = mergeDiscoveredSpecies(animals ?? [], live);
  const catalogProgress = {
    discovered: shownAnimals.filter((animal) => animal.isDiscovered).length,
    total: shownAnimals.length,
  };

  return (
    <CollectionScreen
      animals={shownAnimals}
      progress={animals !== null
        ? catalogProgress
        : (countsFromCollection(live)
          ?? { discovered: user?.discoveredCount ?? 0, total: user?.totalAnimals ?? 0 })}
      isOffline={isOffline}
      refreshing={refreshing}
      refreshError={refreshError ?? (animals ? progress.error : 'El catálogo aún no está disponible.')}
      onRefresh={() => { void refreshCollection(); }}
      onAnimalPress={(id) => router.push({ pathname: '/animal/[id]', params: { id } })}
    />
  );
}
