import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { AppText, BackButton, Button, Card, ImageOrPlaceholder, OfflineBanner, ScreenContainer } from '../components/ui';
import { ZooEvent } from '../models';
import { colors, spacing } from '../theme/tokens';

interface EventDetailScreenProps {
  event: ZooEvent | null;
  loading?: boolean;
  error?: string | null;
  isOffline?: boolean;
  onBackPress: () => void;
  onRetry?: () => void;
}

export function EventDetailScreen({ event, loading = false, error, isOffline = false, onBackPress, onRetry }: EventDetailScreenProps) {
  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.message}>
          <AppText variant="body">Cargando información del evento…</AppText>
        </View>
      </ScreenContainer>
    );
  }

  if (error || !event) {
    return (
      <ScreenContainer>
        {isOffline && <OfflineBanner />}
        <View style={styles.message}>
          <AppText variant="body">{error ?? 'No se encontró el evento.'}</AppText>
          {error && onRetry ? <Button label="Reintentar" compact onPress={onRetry} /> : null}
          <BackButton onPress={onBackPress} />
        </View>
      </ScreenContainer>
    );
  }

  const images = event.imageUrls?.length ? event.imageUrls : [null];
  const starts = [event.date, event.time].filter(Boolean).join(' · ');
  const ends = [event.endDate === event.date ? undefined : event.endDate, event.endTime].filter(Boolean).join(' · ');

  return (
    <ScreenContainer>
      {isOffline && <OfflineBanner />}
      <View style={styles.content}>
        <BackButton onPress={onBackPress} />
        <AppText variant="title">{event.title}</AppText>
        <FlatList
          horizontal
          testID="event-image-carousel"
          data={images}
          keyExtractor={(image, index) => image ? `${index}:${image}` : `placeholder-${index}`}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.imageList}
          renderItem={({ item }) => (
            <ImageOrPlaceholder
              source={item?.trim() ? { uri: item.trim() } : null}
              tint={colors.primary}
              style={styles.eventImage}
            />
          )}
        />
        {starts || ends ? (
          <Card style={styles.details}>
            <AppText variant="subheading" bold>Fecha y horario</AppText>
            {starts ? <AppText variant="body">{ends ? <AppText bold>Inicio · </AppText> : null}{starts}</AppText> : null}
            {ends ? <AppText variant="body"><AppText bold>Fin · </AppText>{ends}</AppText> : null}
          </Card>
        ) : null}
        {event.location.trim() ? (
          <Card style={styles.details}>
            <AppText variant="subheading" bold>Lugar</AppText>
            <AppText variant="body">{event.location}</AppText>
          </Card>
        ) : null}
        {event.description?.trim() ? (
          <Card style={styles.details}>
            <AppText variant="subheading" bold>Acerca del evento</AppText>
            <AppText variant="body" color="textMuted">{event.description}</AppText>
          </Card>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  message: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  imageList: { gap: spacing.md },
  eventImage: { width: 280, height: 180, borderWidth: 1, borderColor: colors.accent },
  details: { gap: spacing.sm },
});
