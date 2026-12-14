import React from 'react';
import {View, ViewProps} from 'react-native';
import {useM3Colors} from '../../theme/M3PaletteContext';
import {isLightHex} from '../../theme/seeds';
import {isTV} from '../../lib/tv';

type SurfaceLevel = 'lowest' | 'low' | 'default' | 'high' | 'highest';

interface SurfaceProps extends ViewProps {
  level?: SurfaceLevel;
  outlined?: boolean;
}

const Surface = ({
  level = 'default',
  outlined = false,
  style,
  ...props
}: SurfaceProps) => {
  const colors = useM3Colors();
  const isLight = isLightHex(colors.background);
  const backgrounds: Record<SurfaceLevel, string> = {
    lowest: colors.surfaceContainerLowest,
    low: colors.surfaceContainerLow,
    default: colors.surfaceContainer,
    high: colors.surfaceContainerHigh,
    highest: colors.surfaceContainerHighest,
  };

  // Modern glass treatment: large radius, a hairline edge and a soft inner
  // highlight instead of a shadow. Borders are static, so scrolling and D-pad
  // focus never trigger a re-rasterization.
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: backgrounds[level],
          borderRadius: isTV ? 24 : 28,
          borderWidth: 1,
          borderColor: outlined
            ? colors.outline
            : isLight
              ? 'rgba(20, 20, 24, 0.08)'
              : 'rgba(255, 255, 255, 0.08)',
          // Keep TV surfaces unclipped so focus glows and scaled cards can
          // spill past the edge; phones keep the rounded clipping.
          overflow: isTV ? 'visible' : 'hidden',
        },
        style,
      ]}
    />
  );
};

export default Surface;
