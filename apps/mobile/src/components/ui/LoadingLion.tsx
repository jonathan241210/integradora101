import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

const atlas = require('../../assets/icon/loading-lion.png');
const columns = 3;
const poses = [0, 1, 2, 3, 4, 5];
// Hold each pose until the next one is ready to appear in the viewport.
const poseStops = poses.flatMap((pose) => [pose, pose === poses.length - 1 ? poses.length : pose + 0.999]);

interface LoadingLionProps {
  size?: number;
  onDark?: boolean;
}

export function LoadingLion({ size = 48, onDark = false }: LoadingLionProps) {
  const [progress] = useState(() => new Animated.Value(0));
  const [motionEnabled, setMotionEnabled] = useState(false);
  const height = Math.round(size * 0.56);

  useEffect(() => {
    let acceptInitialPreference = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      acceptInitialPreference = false;
      setMotionEnabled(!reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (acceptInitialPreference) setMotionEnabled(!reduced);
    }, () => undefined);
    return () => {
      acceptInitialPreference = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!motionEnabled) {
      progress.setValue(0);
      return;
    }
    const run = Animated.loop(Animated.timing(progress, {
      toValue: poses.length,
      duration: 660,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }));
    run.start();
    return () => run.stop();
  }, [motionEnabled, progress]);

  const transform = useMemo(() => {
    const centerY = (height - size) / 2;
    const translateX = poses.flatMap((pose) => {
      const x = -(pose % columns) * size;
      return [x, x];
    });
    const translateY = poses.flatMap((pose) => {
      const y = centerY - Math.floor(pose / columns) * size;
      return [y, y];
    });
    return [
      { translateX: progress.interpolate({ inputRange: poseStops, outputRange: translateX, extrapolate: 'clamp' }) },
      { translateY: progress.interpolate({ inputRange: poseStops, outputRange: translateY, extrapolate: 'clamp' }) },
    ];
  }, [height, progress, size]);

  return (
    <View pointerEvents="none" style={onDark ? styles.surface : undefined} testID="loading-lion">
      <View style={[styles.frame, { width: size, height }]}>
        <Animated.Image
          source={atlas}
          resizeMode="stretch"
          resizeMethod="resize"
          fadeDuration={0}
          style={[styles.atlas, { width: size * columns, height: size * 2, transform }]}
        />
      </View>
    </View>
  );
}

export function RefreshLoadingIndicator({ label }: { label: string }) {
  return (
    <View pointerEvents="none" accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.refresh}>
      <LoadingLion size={34} onDark />
    </View>
  );
}

const styles = StyleSheet.create({
  atlas: { position: 'absolute', top: 0, left: 0, tintColor: colors.primary },
  frame: { overflow: 'hidden' },
  surface: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  refresh: { position: 'absolute', top: spacing.sm, alignSelf: 'center' },
});
