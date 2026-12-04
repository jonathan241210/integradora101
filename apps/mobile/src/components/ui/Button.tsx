import React from 'react';
import { TouchableOpacity, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '../../theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'danger' | 'outline' | 'soft';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  compact?: boolean;
}

export function Button({ label, onPress, variant = 'primary', style, disabled = false, compact = false }: ButtonProps) {
  const getVariantStyle = () => {
    switch (variant) {
      case 'danger': return { backgroundColor: theme.colors.danger, color: theme.colors.textOnPrimary };
      case 'outline': return { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.colors.secondary, color: theme.colors.secondary };
      case 'soft': return { backgroundColor: theme.colors.primarySoft, color: theme.colors.primary };
      default: return { backgroundColor: theme.colors.primary, color: theme.colors.textOnPrimary };
    }
  };

  const variantStyle = getVariantStyle();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || undefined}
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled: true } : undefined}
      style={[styles.button, variantStyle, compact && styles.compact, disabled && styles.disabled, style]}
    >
      <Text style={[styles.text, { color: variantStyle.color, ...(compact && { textAlign: 'center' as const }) }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  disabled: {
    opacity: 0.6,
  },
  compact: { alignSelf: 'flex-start', maxWidth: '100%', paddingHorizontal: theme.spacing.lg },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
});
