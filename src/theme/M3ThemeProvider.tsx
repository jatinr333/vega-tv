import React, {useCallback, useMemo} from 'react';
import {StyleSheet, useColorScheme, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {vars} from 'nativewind';
import {getMaterialColors} from '../platform/materialColors';
import {M3_COLOR_ROLES, roleToCssVar, type MaterialColors} from './colors';
import {
  createCoherentAccentRoles,
  createMinimalSurfaceRoles,
  DEFAULT_SEED,
} from './seeds';
import {resolveThemeBackground} from './backgrounds';
import {M3HostThemeContext, M3PaletteContext} from './M3PaletteContext';
import {ThemeBackdropContext} from './ThemeBackdropContext';
import useThemeStore from '../lib/zustand/themeStore';

export const FIXED_THEME_PRIMARY = '#E4E4E4';

export const M3ThemeProvider = ({children}: {children: React.ReactNode}) => {
  const primary = useThemeStore(state => state.primary);
  const source = useThemeStore(state => state.source);
  const mode = useThemeStore(state => state.mode);
  const backgroundStyle = useThemeStore(state => state.backgroundStyle);
  const systemColorScheme = useColorScheme();

  const resolvedScheme: 'dark' | 'light' =
    mode === 'system'
      ? systemColorScheme === 'light'
        ? 'light'
        : 'dark'
      : mode;

  const resolvedBackground = useMemo(
    () => resolveThemeBackground(backgroundStyle, resolvedScheme),
    [backgroundStyle, resolvedScheme],
  );

  const palette = useMemo<MaterialColors>(() => {
    const generatedPalette = getMaterialColors({
      scheme: resolvedScheme,
      ...(source === 'custom' ? {seedColor: primary} : {}),
    });
    const minimalSurfaces = createMinimalSurfaceRoles(
      resolvedScheme,
      resolvedBackground.baseColor,
    );
    if (
      source === 'custom' &&
      (resolvedScheme === 'light' || primary.toUpperCase() === DEFAULT_SEED)
    ) {
      return {
        ...generatedPalette,
        ...createCoherentAccentRoles(primary || DEFAULT_SEED, resolvedScheme),
        ...minimalSurfaces,
      };
    }
    return {
      ...generatedPalette,
      ...minimalSurfaces,
    };
  }, [primary, resolvedBackground.baseColor, resolvedScheme, source]);

  const hostTheme = useMemo(
    () => ({
      colorScheme: resolvedScheme,
      ...(source === 'custom' ? {seedColor: primary} : {}),
    }),
    [primary, resolvedScheme, source],
  );

  const gradientColors = resolvedBackground.gradientColors;
  const renderBackdrop = useCallback(() => {
    const dark = resolvedScheme === 'dark';
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {gradientColors ? (
          <LinearGradient
            colors={[...gradientColors]}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {/* Static aurora bloom: two soft accent fields give the flat surface
            depth without a per-frame blur or gradient rasterization. */}
        <View
          style={[
            styles.aura,
            {
              top: -180,
              right: -120,
              backgroundColor: palette.primary,
              opacity: dark ? 0.1 : 0.07,
            },
          ]}
        />
        <View
          style={[
            styles.aura,
            {
              bottom: -220,
              left: -140,
              backgroundColor: palette.tertiary,
              opacity: dark ? 0.08 : 0.05,
            },
          ]}
        />
        {/* Vignette keeps long lists anchored to the page background. */}
        <LinearGradient
          colors={['transparent', palette.background]}
          locations={[0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }, [gradientColors, palette.background, palette.primary, palette.tertiary, resolvedScheme]);

  const style = useMemo(() => {
    const entries = M3_COLOR_ROLES.map(role => [
      roleToCssVar(role),
      palette[role],
    ]);
    return vars(Object.fromEntries(entries));
  }, [palette]);

  return (
    <M3HostThemeContext.Provider value={hostTheme}>
      <M3PaletteContext.Provider value={palette}>
        <ThemeBackdropContext.Provider value={renderBackdrop}>
          <View style={[{flex: 1}, style]}>{children}</View>
        </ThemeBackdropContext.Provider>
      </M3PaletteContext.Provider>
    </M3HostThemeContext.Provider>
  );
};

export {useM3Colors, useM3HostTheme} from './M3PaletteContext';

const styles = StyleSheet.create({
  aura: {
    position: 'absolute',
    width: 560,
    height: 560,
    borderRadius: 280,
  },
});
