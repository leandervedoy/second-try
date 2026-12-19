import { Image } from "expo-image";
import { useEffect } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";

/** The Vedoy loop. It goes round once each time `turning` starts, such as when the shop is fetching items. */
export function LoopMark({ size = 40, turning = false }: { size?: number; turning?: boolean }) {
  const reduceMotion = useReduceMotion();
  const turns = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turns.value * 360}deg` }] }));
  useEffect(() => {
    if (turning && !reduceMotion) turns.value = withSpring(Math.round(turns.value) + 1, { dampingRatio: 1, duration: 900 });
  }, [turning, reduceMotion, turns]);
  return (
    <Animated.View style={style}>
      <Image source={require("../../assets/mark.png")} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityLabel="Vedoy" />
    </Animated.View>
  );
}
