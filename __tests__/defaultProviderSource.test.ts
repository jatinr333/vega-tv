import {beforeEach, describe, expect, it, jest} from '@jest/globals';

const mockValues = new Map<string, unknown>();

jest.mock('../src/lib/storage/StorageService', () => ({
  mainStorage: {
    hasKey: (key: string) => mockValues.has(key),
    getBool: (key: string, defaultValue = false) =>
      mockValues.has(key) ? mockValues.get(key) : defaultValue,
    setBool: (key: string, value: boolean) => mockValues.set(key, value),
    getString: (key: string) => mockValues.get(key),
    setString: (key: string, value: string) => mockValues.set(key, value),
    getNumber: (key: string) => mockValues.get(key),
    setNumber: (key: string, value: number) => mockValues.set(key, value),
    getArray: (key: string) => mockValues.get(key),
    setArray: (key: string, value: unknown[]) => mockValues.set(key, value),
    delete: (key: string) => mockValues.delete(key),
  },
}));

jest.mock('../src/lib/storage/sourceTokenStorage', () => ({
  sourceTokenStorage: {
    has: () => false,
    delete: jest.fn(),
  },
  getSourceAuthHeaders: () => ({}),
}));

import {
  DEFAULT_PROVIDER_SEED,
  extensionStorage,
} from '../src/lib/storage/extensionStorage';
import {createProviderSource} from '../src/lib/utils/helpers';

describe('seedDefaultProviderSource', () => {
  beforeEach(() => {
    mockValues.clear();
  });

  it('seeds Zenda-Cross as the default source on a fresh install', () => {
    extensionStorage.seedDefaultProviderSource();

    expect(extensionStorage.getProviderSources()).toEqual([
      {
        author: 'Zenda-Cross',
        url: 'https://raw.githubusercontent.com/Zenda-Cross/vega-providers/refs/heads/main',
        isDefault: true,
      },
    ]);
    expect(extensionStorage.getProviderSource()?.author).toBe('Zenda-Cross');
  });

  it('matches the canonical createProviderSource form for Zenda-Cross', () => {
    const canonical = createProviderSource('Zenda-Cross');
    expect(DEFAULT_PROVIDER_SEED.author).toBe(canonical.author);
    expect(DEFAULT_PROVIDER_SEED.url).toBe(canonical.url);
  });

  it('is idempotent across repeated launches', () => {
    extensionStorage.seedDefaultProviderSource();
    extensionStorage.seedDefaultProviderSource();

    expect(extensionStorage.getProviderSources()).toHaveLength(1);
  });

  it('does not re-add the source after the user removes it', () => {
    extensionStorage.seedDefaultProviderSource();
    extensionStorage.removeProviderSource('Zenda-Cross');
    extensionStorage.seedDefaultProviderSource();

    expect(extensionStorage.getProviderSources()).toEqual([]);
  });

  it('does not add the default source when the user already has sources', () => {
    extensionStorage.addProviderSources('foo', 'https://example.com/foo');
    extensionStorage.seedDefaultProviderSource();

    expect(extensionStorage.getProviderSources().map(s => s.author)).toEqual([
      'foo',
    ]);

    // Even after removing their own source, the default stays unseeded.
    extensionStorage.removeProviderSource('foo');
    extensionStorage.seedDefaultProviderSource();
    expect(extensionStorage.getProviderSources()).toEqual([]);
  });

  it('reseeds after clearAll (fresh start)', () => {
    extensionStorage.seedDefaultProviderSource();
    extensionStorage.clearAll();
    extensionStorage.seedDefaultProviderSource();

    expect(
      extensionStorage.getProviderSources().map(s => s.author),
    ).toEqual(['Zenda-Cross']);
  });
});
