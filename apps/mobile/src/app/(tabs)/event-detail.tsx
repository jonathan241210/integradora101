import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBackWithinTabs } from '../../navigation/tabBack';
import { EventDetailScreen } from '../../screens/EventDetailScreen';
import { useHomeViewModel } from '../../viewmodels/useHomeViewModel';
import { useNetworkStatus } from '../../viewmodels/useNetworkStatus';
import { usePublicContentDetail } from '../../viewmodels/usePublicContentDetail';

export default function EventDetailRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getEventDetails } = useHomeViewModel();
  const { isOffline } = useNetworkStatus();
  const { item, loading, failed, retry } = usePublicContentDetail(id, getEventDetails);

  return (
    <EventDetailScreen
      event={item}
      loading={loading}
      error={failed ? 'No se pudo cargar la información del evento.' : null}
      onRetry={retry}
      isOffline={isOffline}
      onBackPress={() => goBackWithinTabs(router)}
    />
  );
}
