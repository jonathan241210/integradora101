import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { AppText, BackButton, Button, Card, Icon, ScreenContainer } from '../components/ui';
import { VisitorPreferenceKey, VisitorPreferences } from '../models';
import { colors, radius, spacing } from '../theme/tokens';

interface SettingsScreenProps {
  accountName: string;
  accountEmail: string;
  preferences: VisitorPreferences;
  onToggle: (key: VisitorPreferenceKey, value: boolean) => void;
  cameraGranted: boolean;
  cameraReady: boolean;
  onCameraToggle: (enabled: boolean) => void;
  locationGranted?: boolean;
  locationReady?: boolean;
  onLocationToggle?: (enabled: boolean) => void;
  onAccountPress: () => void;
  onPrivacyPress: () => void;
  onHelpPress: () => void;
  onAboutPress: () => void;
  onLogout: () => void;
  onBackPress: () => void;
  busy?: boolean;
  accountBusy?: boolean;
  newsAndEvents?: boolean;
  memoryStatus?: boolean;
  onNotificationToggle?: (key: 'news_and_events' | 'memory_status', value: boolean) => void;
  notificationError?: string | null;
  notificationDenied?: string | null;
}

export function SettingsScreen({
  accountName,
  accountEmail,
  cameraGranted,
  cameraReady,
  onCameraToggle,
  locationGranted = false,
  locationReady = true,
  onLocationToggle,
  onAccountPress,
  onPrivacyPress,
  onHelpPress,
  onAboutPress,
  onLogout,
  onBackPress,
  busy = false,
  accountBusy = false,
  newsAndEvents = false,
  memoryStatus = true,
  onNotificationToggle,
  notificationError = null,
  notificationDenied = null,
}: SettingsScreenProps) {
  const accountLabel = accountBusy
    ? 'Cargando cuenta'
    : accountName
      ? `Cuenta de ${accountName}`
      : 'Cuenta';
  const shownName = accountBusy ? 'Cargando…' : accountName;

  return (
    <ScreenContainer busyMessage={busy ? 'Cerrando sesión…' : null}>
      <View style={styles.page}>
        <BackButton onPress={onBackPress} accessibilityLabel="Volver al perfil" />
        <AppText variant="title">Ajustes</AppText>
        <Pressable
          onPress={onAccountPress}
          disabled={accountBusy}
          accessibilityRole="button"
          accessibilityLabel={accountLabel}
          accessibilityState={{ busy: accountBusy, disabled: accountBusy }}
        >
          <Card style={styles.accountCard}>
            <View style={styles.avatar}>
              <Icon name="person" size={22} color={colors.primary} />
            </View>
            <View style={styles.accountText}>
              <AppText variant="subheading" bold>{shownName}</AppText>
              <AppText variant="small" color="textMuted">{accountBusy ? '' : accountEmail}</AppText>
            </View>
            <Icon name="chevron-forward" size={20} color={colors.textMuted} />
          </Card>
        </Pressable>

        <AppText variant="overline" color="textMuted">Preferencias</AppText>
        <Card style={styles.group}>
          <View style={styles.preference}>
            <View style={styles.row}>
              <Icon name="camera" size={20} color={colors.primary} />
              <AppText variant="body" style={styles.rowLabel}>Cámara</AppText>
              <Switch
                accessibilityLabel="Cámara"
                accessibilityHint="Activa el permiso de cámara. Para desactivarlo, el teléfono abre Ajustes."
                value={cameraGranted}
                disabled={!cameraReady}
                onValueChange={(value) => { void onCameraToggle(value); }}
                trackColor={{ false: colors.border, true: colors.secondary }}
                thumbColor={colors.surface}
              />
            </View>
            <AppText variant="caption" color="textMuted">
              Al activarla se pide el permiso del teléfono. Para quitarla, confirma el cambio en Ajustes del sistema.
            </AppText>
          </View>
          <NotificationSwitch
            label="Noticias y eventos"
            value={newsAndEvents}
            onChange={(value) => onNotificationToggle?.('news_and_events', value)}
          />
          <NotificationSwitch
            label="Estado de mis momentos"
            value={memoryStatus}
            onChange={(value) => onNotificationToggle?.('memory_status', value)}
          />
          {notificationDenied ? <AppText variant="caption" color="textMuted">{notificationDenied}</AppText> : null}
          {notificationError ? <AppText variant="caption" color="textMuted">{notificationError}</AppText> : null}
          <View style={styles.preference}>
            <View style={styles.row}>
              <Icon name="location" size={20} color={colors.primary} />
              <AppText variant="body" style={styles.rowLabel}>Ubicación</AppText>
              <Switch
                accessibilityLabel="Ubicación"
                accessibilityHint="Activa el permiso de ubicación. Para desactivarlo, el teléfono abre Ajustes."
                value={locationGranted}
                disabled={!locationReady}
                onValueChange={(value) => { void onLocationToggle?.(value); }}
                trackColor={{ false: colors.border, true: colors.secondary }}
                thumbColor={colors.surface}
              />
            </View>
            <AppText variant="caption" color="textMuted">
              Al activarla se pide el permiso del teléfono. Para quitarla, confirma el cambio en Ajustes del sistema.
            </AppText>
          </View>
        </Card>

        <AppText variant="overline" color="textMuted">Ayuda y privacidad</AppText>
        <Card style={styles.group}>
          <SettingsLink icon="shield-outline" label="Privacidad" onPress={onPrivacyPress} />
          <SettingsLink icon="help-outline" label="Ayuda y soporte" onPress={onHelpPress} />
          <SettingsLink icon="information-circle-outline" label="Acerca de ARCA-NB" detail="v1.0.0" onPress={onAboutPress} />
        </Card>
        <Button label="Cerrar sesión" variant="outline" compact onPress={onLogout} disabled={busy} />
      </View>
    </ScreenContainer>
  );
}

function NotificationSwitch({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Icon name="notifications" size={20} color={colors.primary} />
      <AppText variant="body" style={styles.rowLabel}>{label}</AppText>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.secondary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function SettingsLink({ icon, label, detail, onPress }: { icon: string; label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={detail ? `${label} ${detail}` : label} style={styles.row}>
      <Icon name={icon} size={20} color={colors.primary} />
      <AppText variant="body" style={styles.rowLabel}>{label}</AppText>
      {detail ? <AppText variant="small" color="textMuted">{detail}</AppText> : null}
      <Icon name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, gap: spacing.md },
  accountCard: {
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountText: { flex: 1, gap: 2 },
  group: { backgroundColor: colors.surface, gap: spacing.sm },
  preference: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  rowLabel: { flex: 1 },
});
