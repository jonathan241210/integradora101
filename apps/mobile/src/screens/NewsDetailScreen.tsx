import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, BackButton, Button, Card, ImageOrPlaceholder, OfflineBanner, ScreenContainer } from '../components/ui';
import { News } from '../models';
import { colors, spacing } from '../theme/tokens';

interface NewsDetailScreenProps {
  news: News | null;
  loading?: boolean;
  error?: string | null;
  isOffline?: boolean;
  onBackPress: () => void;
  onRetry?: () => void;
}

export function NewsDetailScreen({ news, loading = false, error, isOffline = false, onBackPress, onRetry }: NewsDetailScreenProps) {
  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <View style={styles.message}>
          <AppText variant="body">Cargando la noticia…</AppText>
        </View>
      </ScreenContainer>
    );
  }

  if (error || !news) {
    return (
      <ScreenContainer>
        {isOffline && <OfflineBanner />}
        <View style={styles.message}>
          <AppText variant="body">{error || 'No se encontró la noticia.'}</AppText>
          {error && onRetry ? <Button label="Reintentar" compact onPress={onRetry} /> : null}
          <BackButton onPress={onBackPress} />
        </View>
      </ScreenContainer>
    );
  }

  const article = news.content?.trim() || news.body?.trim();
  const validity = news.startDate && news.endDate
    ? news.startDate === news.endDate ? `Vigente el ${news.startDate}` : `Vigente del ${news.startDate} al ${news.endDate}`
    : news.startDate ? `Vigente desde el ${news.startDate}`
    : news.endDate ? `Vigente hasta el ${news.endDate}` : null;

  return (
    <ScreenContainer>
      {isOffline && <OfflineBanner />}
      <View style={styles.content}>
        <BackButton onPress={onBackPress} />
        <AppText variant="title">{news.title}</AppText>
        {news.category || news.date ? (
          <AppText variant="body" color="textMuted">{[news.category, news.date].filter(Boolean).join(' · ')}</AppText>
        ) : null}
        {validity ? <AppText variant="small" color="textMuted">{validity}</AppText> : null}
        <ImageOrPlaceholder
          source={news.imageUrl?.trim() ? { uri: news.imageUrl.trim() } : null}
          tint={colors.primary}
          style={styles.image}
        />
        {article ? (
          <Card style={styles.details}>
            <AppText variant="body">{article}</AppText>
          </Card>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  message: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  image: { width: '100%', height: 200, borderWidth: 1, borderColor: colors.accent },
  details: { gap: spacing.sm },
});
