import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, SvgXml } from 'react-native-svg';
import { ZOO_MAP_CANONICAL_SVG } from '../../data/zooMapCanonicalSvg';
import type { MapPlace } from '../../models';
import { SVG_WIDTH, SVG_HEIGHT } from '../../constants/zoo';
import { colors } from '../../theme/tokens';

interface ZooMapSvgProps {
  highlightedSectionId?: string | null;
  selectedPlaceId?: string | null;
  routeTargetId?: string | null;
  places?: MapPlace[];
}

const CanonicalMap = memo(function CanonicalMap() {
  return (
    <SvgXml
      xml={ZOO_MAP_CANONICAL_SVG}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      testID="zoo-map-canonical-base"
    />
  );
});

const MarkerPin = memo(function MarkerPin({ place, selected, halo }: { place: MapPlace; selected: boolean; halo: boolean }) {
  const cx = place.mapX * SVG_WIDTH;
  const cy = place.mapY * SVG_HEIGHT;
  const color = place.kind === 'service' || place.isVisitorService ? colors.base : colors.enclosure;
  return (
    <G>
      {halo ? <Circle cx={cx} cy={cy} r={16} fill={colors.info} fillOpacity={0.22} stroke={colors.info} strokeWidth={2} /> : null}
      <Circle cx={cx} cy={cy} r={selected ? 11 : 9} fill={selected ? color : colors.surface} stroke={color} strokeWidth={selected ? 3 : 2} />
      <Circle cx={cx} cy={cy} r={selected ? 3.2 : 2.6} fill={selected ? colors.surface : color} />
    </G>
  );
});

export const ZooMapSvg = memo(function ZooMapSvg({ highlightedSectionId, selectedPlaceId, routeTargetId, places = [] }: ZooMapSvgProps) {
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      testID="zoo-map-svg"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Mapa canónico del zoológico con recintos, lugares y caminos"
    >
      <CanonicalMap />
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
          {places.map((place) => (
            <MarkerPin
              key={place.id}
              place={place}
              selected={place.id === selectedPlaceId}
              halo={place.id === selectedPlaceId && place.id !== routeTargetId}
            />
          ))}
        </Svg>
      </View>
      {highlightedSectionId ? (
        <View testID={`map-zone-highlight-${highlightedSectionId}`} style={styles.highlight} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  highlight: { position: 'absolute', width: 0, height: 0 },
});
