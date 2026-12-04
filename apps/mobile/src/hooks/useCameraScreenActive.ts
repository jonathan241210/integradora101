import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useScreenFocusEffect } from './useScreenFocusEffect';

export function useCameraScreenActive(): boolean {
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');

  useScreenFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription?.remove();
  }, []);

  return focused && foreground;
}
