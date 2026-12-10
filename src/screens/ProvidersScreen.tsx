import {useFocusEffect} from '@react-navigation/native';
import {BackHandler, Image, ScrollView, View} from 'react-native';
import React, {useCallback, useEffect, useState} from 'react';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AppText from '../components/ui/Text';
import Surface from '../components/ui/Surface';
import {useM3Colors} from '../theme/M3PaletteContext';
import {TVFocusable, TVFocusGuide} from '../components/tv';
import {isTV} from '../lib/tv';
import {useTVFocusBorderColor} from '../lib/tv/useTVFocusBorderColor';
import AppDialog from '../components/AppDialog';
import {extensionStorage, providersStorage, ProviderExtension} from '../lib/storage';

type Props = NativeStackScreenProps<{Providers: undefined}, 'Providers'>;

export default function ProvidersScreen({navigation}: Props) {
  const colors = useM3Colors();
  const focusBorderColor = useTVFocusBorderColor();
  const [providers, setProviders] = useState<ProviderExtension[]>([]);
  const [disabledProviders, setDisabledProviders] = useState<string[]>([]);

  useEffect(() => {
    setProviders(extensionStorage.getInstalledProviders());
    setDisabledProviders(providersStorage.getDisabledProviders());
  }, []);
  const [addDialogVisible, setAddDialogVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!isTV) {
        return;
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (navigation?.canGoBack?.()) {
          navigation.goBack();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  const toggleProvider = useCallback(
    (providerId: string) => {
      const next = providersStorage.toggleProvider(providerId);
      setDisabledProviders(next);
    },
    [],
  );

  const handleAddSource = () => {
    setAddDialogVisible(true);
  };

  return (
    <TVFocusGuide autoFocus={true} trapFocusRight={true} style={{flex: 1}}>
      <ScrollView
        focusable={false}
        accessible={false}
        className="h-full w-full bg-m3-background"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: 40, paddingTop: 20}}>
        <View className="px-5">
          <View className="mb-4 flex-row items-center justify-between">
            <AppText
              role="headlineLargeEmphasized"
              className="text-m3-on-background">
              Providers
            </AppText>
            <TVFocusable
              accessibilityLabel="Add provider source"
              onPress={handleAddSource}
              focusBorderColor={focusBorderColor}
              style={{
                alignItems: 'center',
                backgroundColor: colors.surfaceContainerHigh,
                borderColor: focusBorderColor,
                borderRadius: 22,
                borderWidth: 1,
                height: 44,
                justifyContent: 'center',
                width: 44,
              }}>
              <MaterialCommunityIcons
                name="plus"
                size={26}
                color="#FFFFFF"
              />
            </TVFocusable>
          </View>
          <AppText
            role="bodyMedium"
            className="text-m3-on-surface-variant mb-4">
            Installed provider sources. Tap enable/disable to toggle a provider.
          </AppText>
          {providers.length === 0 ? (
            <View className="flex items-center justify-center py-12">
              <AppText role="bodyMedium" className="text-m3-on-surface-variant">
                No providers installed yet.
              </AppText>
            </View>
          ) : (
            providers.map((provider: ProviderExtension) => {
              const isDisabled = disabledProviders.includes(provider.value);
              return (
                <Surface
                  key={provider.value}
                  className="mb-3"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                  }}>
                  <View style={{flexDirection: 'row', alignItems: 'center'}}>
                    {provider.icon ? (
                      <Image
                        source={{uri: provider.icon}}
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                        }}
                      />
                    ) : (
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: colors.surfaceContainerHigh,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                          <MaterialCommunityIcons
                            name="movie"
                            size={20}
                            color={colors.onSurfaceVariant}
                          />
                        </View>
                    )}
                    <View className="ml-3">
                      <AppText
                        role="bodyMedium"
                        className="text-m3-on-background font-medium">
                        {provider.display_name || provider.value}
                      </AppText>
                      <AppText
                        role="bodySmall"
                        className="text-m3-on-surface-variant">
                        {provider.value}
                      </AppText>
                    </View>
                  </View>
                  <TVFocusable
                    accessibilityLabel={
                      isDisabled ? 'Enable provider' : 'Disable provider'
                    }
                    onPress={() => toggleProvider(provider.value)}
                    focusBorderColor={focusBorderColor}
                    style={{
                      alignItems: 'center',
                      backgroundColor: isDisabled
                        ? colors.errorContainer
                        : colors.surfaceContainerHigh,
                      borderRadius: 18,
                      height: 36,
                      justifyContent: 'center',
                      minWidth: 110,
                    }}>
                    <AppText
                      role="labelMediumEmphasized"
                      style={{
                        color: isDisabled
                          ? colors.onErrorContainer
                          : colors.onSurfaceVariant,
                        fontWeight: '600',
                      }}>
                      {isDisabled ? 'Enable' : 'Disable'}
                    </AppText>
                  </TVFocusable>
                </Surface>
              );
            })
          )}
        </View>
      </ScrollView>
      <AppDialog
        visible={addDialogVisible}
        title="Add Provider Source"
        message="Provider source URLs can be added in Settings → Extensions → Add source."
        variant="info"
        primary="OK"
        actions={[
          {
            label: 'OK',
            onPress: () => setAddDialogVisible(false),
          },
        ]}
        onDismiss={() => setAddDialogVisible(false)}
      />
    </TVFocusGuide>
  );
}
