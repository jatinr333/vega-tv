import {useCallback, useEffect, useRef} from 'react';

/**
 * Long-press repeat for stepper buttons (TV remote select-hold and touch
 * long-press). Wire `startRepeat` to a button's `onLongPress` and
 * `stopRepeat` to its `onPressOut`. The step callback receives a counter
 * starting at 1 so callers can accelerate large ranges.
 */
export function useStepRepeat(intervalMs = 90) {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopRepeat = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startRepeat = useCallback(
    (step: (count: number) => void) => {
      stopRepeat();
      let count = 0;
      timerRef.current = setInterval(() => {
        count += 1;
        step(count);
      }, intervalMs);
    },
    [stopRepeat, intervalMs],
  );

  useEffect(() => stopRepeat, [stopRepeat]);

  return {startRepeat, stopRepeat};
}
