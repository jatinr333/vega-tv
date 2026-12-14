import React, {forwardRef} from 'react';
import {Pressable, View} from 'react-native';
import FocusGlow from './FocusGlow';
import {useTVFocusBorderColor} from '../../lib/tv/useTVFocusBorderColor';

type Props = React.ComponentProps<typeof Pressable> & {
  focusRadius?: number;
  focusWidth?: number;
};

// Keep layout styles static: NativeWind does not preserve the player's layout
// when a focus-dependent style function is passed through its Pressable wrapper.
const TVFocusPressable = forwardRef<View, Props>(function TVFocusPressableView(
  {children, focusRadius = 12, focusWidth = 2.5, ...props},
  ref,
) {
  const color = useTVFocusBorderColor();
  return (
    <Pressable {...props} ref={ref}>
      {state => (
        <>
          {typeof children === 'function' ? children(state) : children}
          {state.focused ? (
            <FocusGlow
              color={color}
              radius={focusRadius}
              bloom={Math.max(6, focusWidth * 2.4)}
            />
          ) : null}
        </>
      )}
    </Pressable>
  );
});

export default TVFocusPressable;
