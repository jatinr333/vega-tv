import React from 'react';
import {StyleProp, View, ViewStyle} from 'react-native';

export interface FocusGlowProps {
  /** Accent color of the selector. */
  color: string;
  /** Corner radius of the focused element. */
  radius?: number;
  /**
   * Width of the outer bloom. The bloom is drawn outside the element, so the
   * parent needs `overflow: 'visible'` to show all of it. When it is clipped,
   * the crisp ring and the inner sheen still read as a glow.
   */
  bloom?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Neon focus selector shared by every TV surface.
 *
 * Rendered as four stacked borders (outer bloom, mid bloom, crisp edge and an
 * inner sheen) instead of shadows or blurred layers. Borders are static views,
 * so moving focus between cards never rasterizes a blur: only the wrapper's
 * opacity animates on the UI thread.
 */
const FocusGlow = ({color, radius = 12, bloom = 6, style}: FocusGlowProps) => {
  const safeRadius = Math.max(0, radius);
  const midBloom = Math.max(2, Math.round(bloom / 2));

  return (
    <View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          overflow: 'visible',
        },
        style,
      ]}>
      {/* Outer bloom */}
      <View
        style={{
          position: 'absolute',
          top: -bloom,
          right: -bloom,
          bottom: -bloom,
          left: -bloom,
          borderRadius: safeRadius + bloom,
          borderWidth: bloom,
          borderColor: color,
          opacity: 0.13,
        }}
      />
      {/* Mid bloom */}
      <View
        style={{
          position: 'absolute',
          top: -midBloom,
          right: -midBloom,
          bottom: -midBloom,
          left: -midBloom,
          borderRadius: safeRadius + midBloom,
          borderWidth: midBloom,
          borderColor: color,
          opacity: 0.3,
        }}
      />
      {/* Crisp neon edge */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: safeRadius,
          borderWidth: 2,
          borderColor: color,
          opacity: 1,
        }}
      />
      {/* Inner sheen */}
      <View
        style={{
          position: 'absolute',
          top: 2,
          right: 2,
          bottom: 2,
          left: 2,
          borderRadius: Math.max(0, safeRadius - 2),
          borderWidth: 1,
          borderColor: color,
          opacity: 0.35,
        }}
      />
    </View>
  );
};

export default FocusGlow;
