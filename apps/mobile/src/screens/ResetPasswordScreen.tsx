import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, BackButton, Button, ScreenContainer, TextField } from '../components/ui';
import { spacing } from '../theme/tokens';
import { PASSWORD_REQUIREMENTS } from '../viewmodels/authForm';

interface ResetPasswordScreenProps {
  email: string;
  code: string;
  password: string;
  confirmation: string;
  error: string | null;
  onCodeChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  onSubmit: () => void;
  onBackPress: () => void;
  busy?: boolean;
}

export function ResetPasswordScreen({
  email,
  code,
  password,
  confirmation,
  error,
  onCodeChange,
  onPasswordChange,
  onConfirmationChange,
  onSubmit,
  onBackPress,
  busy = false,
}: ResetPasswordScreenProps) {
  return (
    <ScreenContainer busyMessage={busy ? 'Restableciendo contraseña…' : null}>
      <View style={styles.page}>
        <BackButton onPress={onBackPress} accessibilityLabel="Volver a solicitar el código" />
        <AppText variant="title">Nueva contraseña</AppText>
        <AppText variant="body" color="textMuted">
          {email ? `Si hay una cuenta con ${email}, recibirás un código de 6 dígitos.` : 'Escribe el código de 6 dígitos enviado a tu correo.'}
        </AppText>
        <TextField label="Código" value={code} onChangeText={onCodeChange} keyboardType="number-pad" maxLength={6} placeholder="000000" />
        <TextField label="Nueva contraseña" value={password} onChangeText={onPasswordChange} secureTextEntry />
        {error !== PASSWORD_REQUIREMENTS ? <AppText variant="small" color="textMuted">{PASSWORD_REQUIREMENTS}</AppText> : null}
        <TextField label="Confirmar contraseña" value={confirmation} onChangeText={onConfirmationChange} secureTextEntry />
        {error ? <AppText variant="small" color="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
        <Button label="Restablecer contraseña" onPress={onSubmit} disabled={busy} compact />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, gap: spacing.md },
});
