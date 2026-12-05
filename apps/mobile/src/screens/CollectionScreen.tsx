import React from 'react';
import { View, FlatList, RefreshControl, StyleSheet, TouchableOpacity } from 'react-native';
import { ScreenContainer, AppText, Button, ProgressBar, Chip, Card, ImageOrPlaceholder, OfflineBanner, RefreshLoadingIndicator } from '../components/ui';
import { colors, spacing, radius } from '../theme/tokens';
import { Animal } from '../models';

interface CollectionScreenProps {
  animals: Animal[];
  progress: { discovered: number; total: number };
  isOffline?: boolean;
  onAnimalPress: (id: string) => void;
  refreshing?: boolean;
  refreshError?: string | null;
  onRefresh?: () => void;
}

export function CollectionScreen({ animals, progress, isOffline = false, onAnimalPress, refreshing = false, refreshError, onRefresh }: CollectionScreenProps) {
  const [filter, setFilter] = React.useState('all');

  const filteredAnimals = animals.filter(a => {
    if (filter === 'discovered') return a.isDiscovered;
    if (filter === 'undiscovered') return !a.isDiscovered;
    return true;
  });

  return (
    <ScreenContainer scroll={false}>
      {isOffline && <OfflineBanner />}
      <View style={styles.header}>
        <AppText variant="title">Mi Colección</AppText>
        <View style={styles.progressCard}>
          <AppText variant="overline" color="textOnPrimary">Nivel de explorador</AppText>
          <AppText variant="title" color="textOnPrimary">
            {progress.discovered} de {progress.total} descubiertos
          </AppText>
          <ProgressBar
            value={progress.total > 0 ? progress.discovered / progress.total : 0}
            label="Progreso de la colección"
            labelColor="textOnPrimary"
          />
        </View>
        <View style={styles.filterRow}>
          {['all', 'discovered', 'undiscovered'].map(f => (
            <Chip 
              key={f} 
              label={f === 'all' ? 'Todos' : f === 'discovered' ? 'Descubiertos' : 'Por Descubrir'} 
              selected={filter === f} 
              onPress={() => setFilter(f)} 
            />
          ))}
        </View>
        {refreshError && !refreshing ? (
          <View>
            <AppText variant="small" color="danger" accessibilityLiveRegion="polite">{refreshError}</AppText>
            {onRefresh ? <Button label="Reintentar" variant="outline" onPress={onRefresh} style={styles.retry} /> : null}
          </View>
        ) : null}
      </View>

      <View style={styles.listArea}>
        <FlatList
          testID="collection-list"
          data={filteredAnimals}
          onRefresh={onRefresh}
          refreshing={refreshing}
          refreshControl={onRefresh ? (
            <RefreshControl
              testID="collection-refresh"
              accessibilityLabel="Actualizar colección"
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="transparent"
              colors={['transparent']}
              progressBackgroundColor="transparent"
            />
          ) : undefined}
          keyExtractor={(a) => a.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.animalCardSlot}
                accessibilityRole="button"
                accessibilityLabel={item.isDiscovered ? `Ver ${item.commonName}` : `Vista previa de ${item.commonName}, por descubrir`}
                onPress={() => onAnimalPress(item.id)}
              >
                <Card style={styles.animalCard}>
                  <ImageOrPlaceholder
                    source={item.imageUrl?.trim() ? { uri: item.imageUrl.trim() } : null}
                    tint={item.placeholderTint}
                    style={styles.imagePlaceholder}
                    blurRadius={item.isDiscovered ? 0 : 12}
                  />
                  <AppText variant="small" bold center style={styles.animalName}>{item.commonName}</AppText>
                  <View style={[styles.statusPill, item.isDiscovered ? styles.statusOn : styles.statusOff]}>
                    <AppText variant="caption" bold center style={item.isDiscovered ? styles.statusOnText : styles.statusOffText}>
                      {item.isDiscovered ? 'Descubierto' : 'Por descubrir'}
                    </AppText>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
        {onRefresh && refreshing ? <RefreshLoadingIndicator label="Actualizando colección" /> : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.lg, gap: spacing.md },
  progressCard: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  listArea: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.md },
  gridRow: { justifyContent: 'space-between' },
  animalCardSlot: { width: '48%' },
  animalCard: { width: '100%', padding: spacing.sm, alignItems: 'center', gap: spacing.xs, borderColor: colors.border },
  animalName: { width: '100%', minHeight: 36 },
  imagePlaceholder: { width: '100%', height: 128, borderRadius: radius.md, marginBottom: spacing.sm },
  statusPill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  statusOn: { backgroundColor: colors.accent },
  statusOff: { backgroundColor: colors.border },
  statusOnText: { color: colors.text },
  statusOffText: { color: colors.textMuted },
  retry: { alignSelf: 'flex-start', marginTop: spacing.xs },
});
