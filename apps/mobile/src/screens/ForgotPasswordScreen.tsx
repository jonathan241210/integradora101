import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, BackButton, Button, ScreenContainer, TextField } from '../components/ui';
import { spacing } from '../theme/tokens';

interface ForgotPasswordScreenProps {
  email: string;
  error: string | null;
  onEmailChange: (value: string) => void;
  onSubmit: () => void;
  onBackPress: () => void;
  busy?: boolean;
}

export function ForgotPasswordScreen({
  email,
  error,
  onEmailChange,
  onSubmit,
  onBackPress,
  busy = false,
}: ForgotPasswordScreenProps) {
  return (
    <ScreenContainer busyMessage={busy ? 'Enviando código…' : null}>
      <View style={styles.page}>
        <BackButton onPress={onBackPress} accessibilityLabel="Volver al inicio de sesión" />
        <AppText variant="title">¿Olvidaste tu contraseña?</AppText>
        <AppText variant="body" color="textMuted">
          Escribe tu correo para solicitar un código de recuperación.
        </AppText>
        <TextField
          label="Correo electrónico"
          value={email}
          onChangeText={onEmailChange}
          placeholder="correo@ejemplo.com"
          keyboardType="email-address"
        />
        {error ? <AppText variant="small" color="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
        <Button label="Enviar código" onPress={onSubmit} disabled={busy} style={styles.action} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, gap: spacing.md },
  action: { alignSelf: 'flex-start', paddingHorizontal: spacing.lg },
});
