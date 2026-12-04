import { useLocalSearchParams, useRouter } from 'expo-router';
import { AnimalDetailScreen } from '../../screens/AnimalDetailScreen';
import { peekScanResult, scanResultParams } from '../../navigation/presentScanResult';
import { accountSession } from '../../session/accountSession';
import { useAnimalCatalog, useAnimalViewModel } from '../../viewmodels/useAnimalViewModel';
import { mergeDiscoveredSpecies, useVisitorProgress } from '../../viewmodels/useVisitorProgress';
import { useVisitorFavorites } from '../../viewmodels/useFavoriteAnimals';
import { useNetworkStatus } from '../../viewmodels/useNetworkStatus';
import { usePublicContentDetail } from '../../viewmodels/usePublicContentDetail';

export default function AnimalDetailRoute() {
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { getAnimalDetails } = useAnimalViewModel();
  const progress = useVisitorProgress();
  const catalog = useAnimalCatalog(false);
  const { isOffline } = useNetworkStatus();
  const { ids: favoriteIds, toggle, error: favoriteMessage } = useVisitorFavorites();
  const { item: animal, loading, failed, retry } = usePublicContentDetail(id, getAnimalDetails);

  const waitingForDiscovery = accountSession.getStatus() === 'authenticated'
    && progress.loading
    && progress.snapshot === null;
  const listed = catalog?.find((item) => item.id === id);
  const detail = animal && listed ? {
    ...animal,
    imageUrl: listed.imageUrl ?? animal.imageUrl,
    diet: listed.diet ?? animal.diet,
    stats: listed.stats ?? animal.stats,
    funFact: listed.funFact,
  } : animal;
  const shown = detail ? mergeDiscoveredSpecies([detail], progress.snapshot)[0] : null;

  return (
    <AnimalDetailScreen
      animal={shown}
      loading={loading || waitingForDiscovery}
      isOffline={isOffline}
      error={failed ? 'No se pudo cargar la ficha del animal.' : null}
      onRetry={retry}
      onBackPress={() => {
        if (from === 'scan-result') {
          const saved = peekScanResult();
          if (saved) {
            router.navigate({ pathname: '/scan-result', params: scanResultParams(saved) });
            return;
          }
        }
        router.back();
      }}
      onNavigatePress={() => router.push(shown?.isDiscovered ? { pathname: '/map', params: { speciesId: id } } : '/discover')}
      isFavorite={shown?.isDiscovered === true && typeof id === 'string' && favoriteIds.includes(id)}
      favoriteMessage={favoriteMessage}
      onToggleFavorite={typeof id === 'string' && shown ? () => { void toggle(id, shown.isDiscovered); } : undefined}
    />
  );
}
