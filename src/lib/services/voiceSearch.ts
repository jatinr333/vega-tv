import {NativeModules, Platform} from 'react-native';

// Native side: native-src/android/com/vega/VoiceSearchModule.kt. It launches
// the platform speech recognizer (Android TV / Google TV) and resolves with
// the first transcript. Fire OS has no app recognizer: Alexa owns voice there,
// so `isAvailable()` is false and the search screen opens the on-screen
// keyboard instead, where holding the Alexa button dictates into the field.
const getModule = () => NativeModules.VegaVoiceSearch;

export type VoiceSearchStatus = 'ok' | 'cancelled' | 'unavailable';

export interface VoiceSearchResult {
  status: VoiceSearchStatus;
  text?: string;
}

export const isVoiceSearchAvailable = async (): Promise<boolean> => {
  const module = getModule();
  if (Platform.OS !== 'android' || typeof module?.isAvailable !== 'function') {
    return false;
  }
  try {
    return Boolean(await module.isAvailable());
  } catch {
    return false;
  }
};

export const startVoiceSearch = async (): Promise<VoiceSearchResult> => {
  const module = getModule();
  if (Platform.OS !== 'android' || typeof module?.start !== 'function') {
    return {status: 'unavailable'};
  }
  try {
    const result = await module.start();
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    if (result?.status === 'ok' && text) {
      return {status: 'ok', text};
    }
    return {status: result?.status === 'cancelled' ? 'cancelled' : 'unavailable'};
  } catch {
    return {status: 'unavailable'};
  }
};
