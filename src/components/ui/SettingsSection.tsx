import React, {ReactNode} from 'react';
import {View} from 'react-native';
import Surface from './Surface';
import AppText from './Text';
import {isTV} from '../../lib/tv';
import {useM3Colors} from '../../theme/M3PaletteContext';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
  headerAction?: ReactNode;
}

const SettingsSection = ({title, children, headerAction}: SettingsSectionProps) => {
  const colors = useM3Colors();
  return (
    <View className="mb-7">
      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <View
            style={{
              width: 3,
              height: 16,
              borderRadius: 2,
              marginRight: 9,
              backgroundColor: colors.primary,
            }}
          />
          <AppText
            role="labelLargeEmphasized"
            style={{
              color: colors.onSurfaceVariant,
              letterSpacing: 1.1,
              textTransform: 'uppercase',
            }}>
            {title}
          </AppText>
        </View>
        {headerAction}
      </View>
      <Surface level="low" className={isTV ? undefined : 'overflow-hidden'}>
        {children}
      </Surface>
    </View>
  );
};

export default SettingsSection;
