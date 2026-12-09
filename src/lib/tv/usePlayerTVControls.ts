import {clampTimelineSeek, playbackTimeline, type PlaybackTimeline} from '../player/liveTimeline';
import {useState, useRef, useCallback, useEffect} from 'react';
import {isTV} from './constants';
import {useTVRemote} from './useTVRemote';
import {settingsStorage} from '../storage';

// Focused and idle controls share border width and padding, so focus only
// changes the color and the control row does not reflow.
const TV_CONTROL_IDLE_STYLE = {
  borderWidth: 2.5,
  borderColor: 'transparent',
  borderRadius: 12,
  padding: 4,
};

interface UsePlayerTVControlsOptions {
  playerRef: React.RefObject<any>;
  timelineRef?: React.RefObject<PlaybackTimeline>;
  videoPositionRef: React.RefObject<{position: number; duration: number}>;
  showSettings: boolean;
  setShowSettings: (show: boolean) => void;
  showControls: boolean;
  setShowControls: (show: boolean) => void;
  showEpisodeSidebar?: boolean;
  setShowEpisodeSidebar?: (show: boolean) => void;
  primaryColor: string;
  onTogglePlayPause?: () => void;
  /** Explicit play/pause for dedicated media keys; falls back to toggle. */
  onSetPlaying?: (playing: boolean) => void;
  onNextEpisode?: () => void;
  onPreviousEpisode?: () => void;
  onSeekNotification?: (text: string) => void;
  /** Leave remote keys to native focus while an overlay owns the screen. */
  remoteSuspended?: boolean;
}

export const usePlayerTVControls = ({
  playerRef,
  timelineRef,
  videoPositionRef,
  showSettings,
  setShowSettings,
  showControls,
  setShowControls,
  showEpisodeSidebar = false,
  setShowEpisodeSidebar,
  onTogglePlayPause,
  onSetPlaying,
  onNextEpisode,
  onPreviousEpisode,
  onSeekNotification,
  remoteSuspended = false,
}: UsePlayerTVControlsOptions) => {
  const [isTVControlsVisible, setIsTVControlsVisible] = useState(false);
  const [tvFocusedControl, setTVFocusedControl] = useState<string | null>(null);
  const [scrubPosition, setScrubPosition] = useState<number | null>(null);
  const tvControlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingSeekPositionRef = useRef<number | null>(null);
  const seekDeltaAccumulatorRef = useRef<number>(0);
  const seekDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  // Read the setting live: the Player stays mounted in the stack, so a value
  // captured at mount would ignore changes made in Settings.
  const getSeekAmount = useCallback(() => settingsStorage.getSeekInterval(), []);
  const getScrubAmount = useCallback(() => getSeekAmount() * 3, [getSeekAmount]);
  const focusedControlRef = useRef<string | null>(null);
  focusedControlRef.current = tvFocusedControl;

  const showTVControls = useCallback(() => {
    setIsTVControlsVisible(true);
    setShowControls(true);
    if (tvControlsTimeoutRef.current) {
      clearTimeout(tvControlsTimeoutRef.current);
    }
    tvControlsTimeoutRef.current = setTimeout(() => {
      if (showSettings || showEpisodeSidebar) {
        return;
      }
      // The video surface becomes the preferred focus target when controls
      // unmount, so an idle focused button must not keep them on screen forever.
      focusedControlRef.current = null;
      setTVFocusedControl(null);
      setScrubPosition(null);
      setIsTVControlsVisible(false);
      setShowControls(false);
    }, 8000);
  }, [setShowControls, showSettings, showEpisodeSidebar]);

  const seekTarget = useCallback((position: number) => {
    const timeline = timelineRef?.current ?? playbackTimeline({}, videoPositionRef.current.duration);
    return clampTimelineSeek(position, timeline);
  }, [timelineRef, videoPositionRef]);

  const performTVSeek = useCallback(
    (delta: number) => {
      if (!playerRef.current || !videoPositionRef.current) {
        return;
      }

      const currentBase =
        pendingSeekPositionRef.current !== null
          ? pendingSeekPositionRef.current
          : videoPositionRef.current.position || 0;

      const targetPos = seekTarget(currentBase + delta);
      if (targetPos === undefined) { showTVControls(); return; }
      pendingSeekPositionRef.current = targetPos;
      seekDeltaAccumulatorRef.current += delta;
      showTVControls();

      const sign = seekDeltaAccumulatorRef.current >= 0 ? '+' : '';
      const mins = Math.floor(targetPos / 60);
      const secs = Math.floor(targetPos % 60);
      const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      onSeekNotification?.(`${sign}${seekDeltaAccumulatorRef.current}s (${timeStr})`);

      if (seekDebounceTimerRef.current) {
        clearTimeout(seekDebounceTimerRef.current);
      }
      seekDebounceTimerRef.current = setTimeout(() => {
        if (playerRef.current && pendingSeekPositionRef.current !== null) {
          const target = seekTarget(pendingSeekPositionRef.current);
          if (target !== undefined) playerRef.current.seek?.(target);
          pendingSeekPositionRef.current = null;
          seekDeltaAccumulatorRef.current = 0;
        }
      }, 350);
    },
    [playerRef, videoPositionRef, onSeekNotification, showTVControls, seekTarget],
  );

  const handleTVSeekForward = useCallback(() => {
    performTVSeek(getSeekAmount());
  }, [performTVSeek, getSeekAmount]);

  const handleTVSeekBackward = useCallback(() => {
    performTVSeek(-getSeekAmount());
  }, [performTVSeek, getSeekAmount]);

  const moveScrubber = useCallback((delta: number) => {
    const duration = videoPositionRef.current?.duration || 0;
    if (duration <= 0) return;
    setScrubPosition(previous =>
      seekTarget((previous ?? videoPositionRef.current.position) + delta) ?? null,
    );
    showTVControls();
  }, [showTVControls, videoPositionRef, seekTarget]);

  const confirmScrub = useCallback(() => {
    if (scrubPosition !== null) {
      const target = seekTarget(scrubPosition);
      if (target !== undefined) playerRef.current?.seek?.(target);
    }
    setScrubPosition(null);
    showTVControls();
  }, [playerRef, scrubPosition, showTVControls, seekTarget]);
  const cancelScrub = useCallback(() => setScrubPosition(null), []);
  const hideTVControls = useCallback(() => {
    if (tvControlsTimeoutRef.current) clearTimeout(tvControlsTimeoutRef.current);
    setIsTVControlsVisible(false);
    setShowControls(false);
    setTVFocusedControl(null);
  }, [setShowControls]);

  useEffect(() => {
    if (!isTV) return;
    if (showSettings || showEpisodeSidebar) {
      if (tvControlsTimeoutRef.current) clearTimeout(tvControlsTimeoutRef.current);
    } else if (showControls) {
      showTVControls();
    }
    // Opening a menu suspends idle hiding; closing it starts a fresh timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSettings, showEpisodeSidebar]);

  useTVRemote(
    useCallback(
      evt => {
        if (!isTV || remoteSuspended) {
          return;
        }
        // Android remotes emit key-down and key-up phases. Acting on both
        // double-toggles play/pause and double-seeks. Undefined action
        // (some OEMs, test harnesses) is treated as key-down.
        if (evt?.eventKeyAction === 1) {
          return;
        }
        const eventType = evt?.eventType;
        switch (eventType) {
          case 'select':
            if (!showControls && !isTVControlsVisible && !showSettings && !showEpisodeSidebar) {
              showTVControls();
            }
            break;
          case 'playPause':
            if (showSettings || showEpisodeSidebar) break;
            onTogglePlayPause?.();
            showTVControls();
            break;
          case 'play':
            if (showSettings || showEpisodeSidebar) break;
            if (onSetPlaying) onSetPlaying(true);
            else onTogglePlayPause?.();
            showTVControls();
            break;
          case 'pause':
          case 'stop':
            if (showSettings || showEpisodeSidebar) break;
            if (onSetPlaying) onSetPlaying(false);
            else if (eventType === 'pause') onTogglePlayPause?.();
            showTVControls();
            break;
          case 'next':
          case 'channelUp':
            if (!showSettings && !showEpisodeSidebar) onNextEpisode?.();
            break;
          case 'previous':
          case 'channelDown':
            if (!showSettings && !showEpisodeSidebar) onPreviousEpisode?.();
            break;
          case 'menu':
          case 'info':
            if (showSettings) setShowSettings(false);
            else if (!showEpisodeSidebar) {
              setShowSettings(true);
              showTVControls();
            }
            break;
          case 'longSelect':
            if (!showSettings && !showEpisodeSidebar) {
              setShowSettings(true);
              showTVControls();
            }
            break;
          case 'fastForward':
          case 'skipForward':
            if (showSettings || showEpisodeSidebar) break;
            performTVSeek(getSeekAmount());
            break;
          case 'rewind':
          case 'skipBackward':
            if (showSettings || showEpisodeSidebar) break;
            performTVSeek(-getSeekAmount());
            break;
          case 'longRight':
          case 'longFastForward':
            if (showSettings || showEpisodeSidebar) break;
            if (tvFocusedControl === 'timeline') moveScrubber(getScrubAmount() * 3);
            else if (tvFocusedControl === null || tvFocusedControl === 'play_pause' || eventType === 'longFastForward') performTVSeek(getSeekAmount() * 3);
            break;
          case 'longLeft':
          case 'longRewind':
            if (showSettings || showEpisodeSidebar) break;
            if (tvFocusedControl === 'timeline') moveScrubber(-getScrubAmount() * 3);
            else if (tvFocusedControl === null || tvFocusedControl === 'play_pause' || eventType === 'longRewind') performTVSeek(-getSeekAmount() * 3);
            break;
          case 'left':
            if (showSettings || showEpisodeSidebar) {
              break;
            }
            if (tvFocusedControl === 'timeline') {
              moveScrubber(-getScrubAmount());
              break;
            }
            if (tvFocusedControl === 'play_pause') {
              handleTVSeekBackward();
              break;
            }
            if (tvFocusedControl !== null && (showControls || isTVControlsVisible)) {
              // Spatial navigation owns this press; just keep controls alive.
              showTVControls();
              break;
            }
            handleTVSeekBackward();
            break;
          case 'right':
            if (showSettings || showEpisodeSidebar) {
              break;
            }
            if (tvFocusedControl === 'timeline') {
              moveScrubber(getScrubAmount());
              break;
            }
            if (tvFocusedControl === 'play_pause') {
              handleTVSeekForward();
              break;
            }
            if (tvFocusedControl !== null && (showControls || isTVControlsVisible)) {
              showTVControls();
              break;
            }
            handleTVSeekForward();
            break;
          case 'up':
          case 'down':
            if (!showSettings && !showEpisodeSidebar) {
              showTVControls();
            }
            break;
          // No 'back' case: Player's BackHandler owns the back ladder.
          // Handling it here too double-fires on Android (TVEvent + hardware
          // back), skipping the two-stage controls-hide.
        }
      },
      [
        showControls,
        isTVControlsVisible,
        showSettings,
        showEpisodeSidebar,
        tvFocusedControl,
        onTogglePlayPause,
        onSetPlaying,
        onNextEpisode,
        onPreviousEpisode,
        performTVSeek,
        handleTVSeekBackward,
        handleTVSeekForward,
        showTVControls,
        scrubPosition,
        cancelScrub,
        hideTVControls,
        moveScrubber,
        setShowSettings,
        setShowEpisodeSidebar,
        setShowControls,
        remoteSuspended,
        getSeekAmount,
        getScrubAmount,
      ],
    ),
    isTV,
  );

  useEffect(() => {
    return () => {
      if (tvControlsTimeoutRef.current) {
        clearTimeout(tvControlsTimeoutRef.current);
      }
      if (seekDebounceTimerRef.current) {
        clearTimeout(seekDebounceTimerRef.current);
      }
    };
  }, []);

  const getTVFocusProps = useCallback(
    (controlId: string) => {
      if (!isTV) {
        return {};
      }
      if (showSettings || showEpisodeSidebar || !showControls || remoteSuspended) {
        return {
          focusable: false,
          isTVSelectable: false,
          style: TV_CONTROL_IDLE_STYLE,
        };
      }
      return {
        focusable: true,
        isTVSelectable: true,
        onFocus: () => {
          setTVFocusedControl(controlId);
          showTVControls();
        },
        onBlur: () => {
          setTVFocusedControl(prev => (prev === controlId ? null : prev));
          if (controlId === 'timeline') setScrubPosition(null);
        },
        // The outline is drawn by TVFocusPressable from native focus state;
        // this style only reserves the same space so rows don't reflow.
        style: TV_CONTROL_IDLE_STYLE,
      };
    },
    [showTVControls, showSettings, showEpisodeSidebar, showControls, remoteSuspended],
  );

  return {
    isTV,
    isTVControlsVisible,
    tvFocusedControl,
    setTVFocusedControl,
    showTVControls,
    handleTVSeekForward,
    handleTVSeekBackward,
    performTVSeek,
    scrubPosition,
    confirmScrub,
    cancelScrub,
    hideTVControls,
    getTVFocusProps,
  };
};
