import { useEffect, useState, type ReactNode } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "../hooks/useReducedMotion";

/** Short spring entrance (scale and fade) for result marks such as the approved or rejected check. */
export function PopIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.spring(progress, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, progress]);

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  return <Animated.View style={[{ opacity: progress, transform: [{ scale }] }, style]}>{children}</Animated.View>;
}
