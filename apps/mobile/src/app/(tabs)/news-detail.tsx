import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBackWithinTabs } from '../../navigation/tabBack';
import { NewsDetailScreen } from '../../screens/NewsDetailScreen';
import { useHomeViewModel } from '../../viewmodels/useHomeViewModel';
import { useNetworkStatus } from '../../viewmodels/useNetworkStatus';
import { usePublicContentDetail } from '../../viewmodels/usePublicContentDetail';

export default function NewsDetailRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { reloadNewsDetails } = useHomeViewModel();
  const { isOffline } = useNetworkStatus();
  const { item, loading, failed, retry } = usePublicContentDetail(id, reloadNewsDetails);

  return (
    <NewsDetailScreen
      news={item}
      loading={loading}
      error={failed ? 'No se pudo cargar la noticia.' : null}
      onRetry={retry}
      isOffline={isOffline}
      onBackPress={() => goBackWithinTabs(router)}
    />
  );
}
