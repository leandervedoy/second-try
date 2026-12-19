import { useAnimatedStyle, useSharedValue, withSequence, withSpring } from "react-native-reanimated";

import { tempo, useReduceMotion } from "./motion";

/** The small dip a control makes under the finger: spread `handlers` on the Pressable, `style` on an inner Animated.View. */
export function usePressScale(to = 0.97) {
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const move = (value: number) => {
    if (!reduceMotion) scale.value = withSpring(value, { dampingRatio: 1, duration: tempo.press });
  };
  return { style, handlers: { onPressIn: () => move(to), onPressOut: () => move(1) } };
}

/** A symbol that swells and settles when it is switched on: call `pop()` at the moment it changes. */
export function usePop() {
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const pop = () => {
    if (reduceMotion) return;
    scale.value = withSequence(withSpring(1.3, { dampingRatio: 1, duration: 140 }), withSpring(1, { dampingRatio: 0.8, duration: tempo.card }));
  };
  return { style, pop };
}
