import {playbackTimeline, type PlaybackTimeline} from '../src/lib/player/liveTimeline';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {usePlayerTVControls} from '../src/lib/tv/usePlayerTVControls';

let mockSeekInterval = 10;
let mockTimeline: {current: PlaybackTimeline} | undefined;
let mockRemoteHandler:
  | ((event: {eventType: string; eventKeyAction?: number}) => void)
  | undefined;

jest.mock('../src/lib/tv/constants', () => ({isTV: true}));
jest.mock('../src/lib/tv/useTVRemote', () => ({
  useTVRemote: (
    handler: (event: {eventType: string; eventKeyAction?: number}) => void,
  ) => {
    mockRemoteHandler = handler;
  },
}));
jest.mock('../src/lib/tv/useTVFocusBorderColor', () => ({
  useTVFocusBorderColor: () => '#fff',
}));
jest.mock('../src/lib/storage', () => ({
  settingsStorage: {getSeekInterval: () => mockSeekInterval},
}));

const seek = jest.fn();

const Harness = () => {
  usePlayerTVControls({
    playerRef: {current: {seek}},
    timelineRef: mockTimeline,
    videoPositionRef: {current: {position: 100, duration: 1000}},
    showSettings: false,
    setShowSettings: jest.fn(),
    showControls: false,
    setShowControls: jest.fn(),
    primaryColor: '#fff',
  });
  return null;
};

const seekAfterRemoteEvent = (eventType: string) => {
  let tree: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(React.createElement(Harness));
  });
  act(() => mockRemoteHandler?.({eventType}));
  act(() => {
    jest.advanceTimersByTime(400);
  });
  act(() => tree.unmount());
};

describe('TV seek interval', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    seek.mockClear();
    mockTimeline = undefined;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('seeks by ten seconds by default', () => {
    mockSeekInterval = 10;
    seekAfterRemoteEvent('right');
    expect(seek).toHaveBeenCalledWith(110);
  });

  it('uses the saved seek interval for the D-pad and media keys', () => {
    mockSeekInterval = 85;
    seekAfterRemoteEvent('right');
    expect(seek).toHaveBeenLastCalledWith(185);

    seekAfterRemoteEvent('rewind');
    expect(seek).toHaveBeenLastCalledWith(15);
  });
});

describe('TV live window seeking', () => {
  beforeEach(() => { jest.useFakeTimers(); seek.mockClear(); mockSeekInterval = 10; });
  afterEach(() => { jest.useRealTimers(); mockTimeline = undefined; });

  it('ignores media and D-pad seeks without DVR', () => {
    mockTimeline = {current: playbackTimeline({isLive: true, isSeekable: false, seekableDuration: 120})};
    seekAfterRemoteEvent('right');
    seekAfterRemoteEvent('rewind');
    expect(seek).not.toHaveBeenCalled();
  });

  it('clamps DVR seeks to the current window', () => {
    mockTimeline = {current: playbackTimeline({isLive: true, isSeekable: true, seekableDuration: 105})};
    seekAfterRemoteEvent('right');
    expect(seek).toHaveBeenLastCalledWith(105);
  });

  it('rechecks the window when a delayed remote seek lands', () => {
    mockTimeline = {current: playbackTimeline({isLive: true, isSeekable: true, seekableDuration: 120})};
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(React.createElement(Harness)); });
    act(() => mockRemoteHandler?.({eventType: 'right'}));
    mockTimeline.current = playbackTimeline({isLive: true, isSeekable: true, seekableDuration: 90});
    act(() => jest.advanceTimersByTime(400));
    expect(seek).toHaveBeenLastCalledWith(90);
    act(() => tree.unmount());
  });

  it('cancels a pending seek if the stream becomes unseekable', () => {
    mockTimeline = {current: playbackTimeline({isLive: true, isSeekable: true, seekableDuration: 120})};
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(React.createElement(Harness)); });
    act(() => mockRemoteHandler?.({eventType: 'right'}));
    mockTimeline.current = playbackTimeline({isLive: true, isSeekable: false, seekableDuration: 120});
    act(() => jest.advanceTimersByTime(400));
    expect(seek).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe('TV remote key handling', () => {
  const toggle = jest.fn();
  const setPlaying = jest.fn();
  const nextEpisode = jest.fn();
  const previousEpisode = jest.fn();
  const setShowSettings = jest.fn();

  const CallbacksHarness = () => {
    usePlayerTVControls({
      playerRef: {current: {seek}},
      videoPositionRef: {current: {position: 100, duration: 1000}},
      showSettings: false,
      setShowSettings,
      showControls: false,
      setShowControls: jest.fn(),
      primaryColor: '#fff',
      onTogglePlayPause: toggle,
      onSetPlaying: setPlaying,
      onNextEpisode: nextEpisode,
      onPreviousEpisode: previousEpisode,
    });
    return null;
  };

  const mount = () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(React.createElement(CallbacksHarness));
    });
    return tree;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    seek.mockClear();
    toggle.mockClear();
    setPlaying.mockClear();
    nextEpisode.mockClear();
    previousEpisode.mockClear();
    setShowSettings.mockClear();
    mockSeekInterval = 10;
    mockTimeline = undefined;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('ignores key-up events so presses do not fire twice', () => {
    const tree = mount();
    act(() => mockRemoteHandler?.({eventType: 'right', eventKeyAction: 1}));
    act(() => mockRemoteHandler?.({eventType: 'playPause', eventKeyAction: 1}));
    act(() => jest.advanceTimersByTime(400));
    expect(seek).not.toHaveBeenCalled();
    expect(toggle).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('maps dedicated play/pause/stop keys to explicit playback state', () => {
    const tree = mount();
    act(() => mockRemoteHandler?.({eventType: 'play'}));
    act(() => mockRemoteHandler?.({eventType: 'pause'}));
    act(() => mockRemoteHandler?.({eventType: 'stop'}));
    act(() => mockRemoteHandler?.({eventType: 'playPause'}));
    expect(setPlaying).toHaveBeenCalledWith(true);
    expect(setPlaying).toHaveBeenCalledWith(false);
    expect(setPlaying).toHaveBeenCalledTimes(3);
    expect(toggle).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('maps next/previous/channel keys to episode handlers', () => {
    const tree = mount();
    act(() => mockRemoteHandler?.({eventType: 'next'}));
    act(() => mockRemoteHandler?.({eventType: 'channelDown'}));
    expect(nextEpisode).toHaveBeenCalledTimes(1);
    expect(previousEpisode).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('opens settings on menu key', () => {
    const tree = mount();
    act(() => mockRemoteHandler?.({eventType: 'menu'}));
    expect(setShowSettings).toHaveBeenCalledWith(true);
    act(() => tree.unmount());
  });

  it('applies seek interval changes without remounting', () => {
    const tree = mount();
    act(() => mockRemoteHandler?.({eventType: 'right'}));
    act(() => jest.advanceTimersByTime(400));
    expect(seek).toHaveBeenLastCalledWith(110);

    mockSeekInterval = 85;
    act(() => mockRemoteHandler?.({eventType: 'right'}));
    act(() => jest.advanceTimersByTime(400));
    expect(seek).toHaveBeenLastCalledWith(185);
    act(() => tree.unmount());
  });
});
