jest.mock('react-native', () => ({
  NativeModules: {
    VegaVoiceSearch: {isAvailable: jest.fn(), start: jest.fn()},
  },
  Platform: {OS: 'android'},
}));

import {
  isVoiceSearchAvailable,
  startVoiceSearch,
} from '../src/lib/services/voiceSearch';

const nativeModule = (jest.requireMock('react-native') as any).NativeModules
  .VegaVoiceSearch as {isAvailable: jest.Mock; start: jest.Mock};

beforeEach(() => {
  nativeModule.isAvailable.mockReset();
  nativeModule.start.mockReset();
});

describe('voice search', () => {
  it('reports availability from the native recognizer', async () => {
    nativeModule.isAvailable.mockResolvedValue(true);
    await expect(isVoiceSearchAvailable()).resolves.toBe(true);
    nativeModule.isAvailable.mockResolvedValue(false);
    await expect(isVoiceSearchAvailable()).resolves.toBe(false);
  });

  it('treats a missing native module as unavailable', async () => {
    const rn = jest.requireMock('react-native') as any;
    const module = rn.NativeModules.VegaVoiceSearch;
    rn.NativeModules.VegaVoiceSearch = undefined;
    await expect(isVoiceSearchAvailable()).resolves.toBe(false);
    await expect(startVoiceSearch()).resolves.toEqual({status: 'unavailable'});
    rn.NativeModules.VegaVoiceSearch = module;
  });

  it('returns the transcript and trims it', async () => {
    nativeModule.start.mockResolvedValue({status: 'ok', text: '  the matrix '});
    await expect(startVoiceSearch()).resolves.toEqual({
      status: 'ok',
      text: 'the matrix',
    });
  });

  it('maps empty or failed transcripts to cancelled/unavailable', async () => {
    nativeModule.start.mockResolvedValue({status: 'ok', text: '   '});
    await expect(startVoiceSearch()).resolves.toEqual({status: 'unavailable'});
    nativeModule.start.mockResolvedValue({status: 'cancelled'});
    await expect(startVoiceSearch()).resolves.toEqual({status: 'cancelled'});
    nativeModule.start.mockRejectedValue(new Error('recognizer crashed'));
    await expect(startVoiceSearch()).resolves.toEqual({status: 'unavailable'});
  });
});
