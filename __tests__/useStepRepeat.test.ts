import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {useStepRepeat} from '../src/lib/hooks/useStepRepeat';

let api: ReturnType<typeof useStepRepeat> | undefined;

const Harness = () => {
  api = useStepRepeat();
  return null;
};

describe('useStepRepeat', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    api = undefined;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('repeats steps with an increasing count until stopped', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(React.createElement(Harness));
    });
    const step = jest.fn();

    act(() => api?.startRepeat(step));
    act(() => jest.advanceTimersByTime(90));
    expect(step).toHaveBeenCalledWith(1);
    act(() => jest.advanceTimersByTime(180));
    expect(step).toHaveBeenCalledWith(2);
    expect(step).toHaveBeenCalledWith(3);
    expect(step).toHaveBeenCalledTimes(3);

    act(() => api?.stopRepeat());
    act(() => jest.advanceTimersByTime(500));
    expect(step).toHaveBeenCalledTimes(3);

    act(() => tree.unmount());
  });

  it('stops repeating on unmount', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(React.createElement(Harness));
    });
    const step = jest.fn();

    act(() => api?.startRepeat(step));
    act(() => jest.advanceTimersByTime(90));
    expect(step).toHaveBeenCalledTimes(1);

    act(() => tree.unmount());
    act(() => jest.advanceTimersByTime(500));
    expect(step).toHaveBeenCalledTimes(1);
  });

  it('restarting replaces the previous repeat', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(React.createElement(Harness));
    });
    const first = jest.fn();
    const second = jest.fn();

    act(() => api?.startRepeat(first));
    act(() => jest.advanceTimersByTime(90));
    act(() => api?.startRepeat(second));
    act(() => jest.advanceTimersByTime(180));

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenLastCalledWith(2);

    act(() => tree.unmount());
  });
});
