import { useEffect, useState } from "react";
import { Animated, Easing, Text, type StyleProp, type TextStyle } from "react-native";
import { useReducedMotion } from "../hooks/useReducedMotion";

/**
 * A figure that counts up to its real value once per change (700 ms). It never invents numbers: the
 * final text is always `format(value)`, and with "reduce motion" it is shown directly.
 */
export function AnimatedCounter({
  value,
  format = (current) => String(Math.round(current)),
  style,
  duration = 700,
}: {
  value: number;
  format?: (current: number) => string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const progress = new Animated.Value(0);
    const id = progress.addListener(({ value: ratio }) => setDisplay(value * ratio));
    Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => {
      progress.removeListener(id);
      progress.stopAnimation();
    };
  }, [value, duration, reduceMotion]);

  return (
    <Text accessibilityLabel={format(value)} adjustsFontSizeToFit numberOfLines={1} style={style}>
      {format(reduceMotion ? value : display)}
    </Text>
  );
}
