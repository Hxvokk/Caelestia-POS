import { Modal, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MAX_SCALE = 4;

/** Gesture layer; it is mounted only while the modal is open, so every opening starts at scale 1. */
function ZoomStage({ uri, accessibilityLabel }: { uri: string; accessibilityLabel?: string }) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * event.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1) {
        x.value = withTiming(0);
        y.value = withTiming(0);
        savedX.value = 0;
        savedY.value = 0;
      }
    });

  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (scale.value <= 1) return;
      x.value = savedX.value + event.translationX;
      y.value = savedY.value + event.translationY;
    })
    .onEnd(() => {
      savedX.value = x.value;
      savedY.value = y.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      const target = scale.value > 1 ? 1 : 2.5;
      scale.value = withTiming(target);
      savedScale.value = target;
      if (target === 1) {
        x.value = withTiming(0);
        y.value = withTiming(0);
        savedX.value = 0;
        savedY.value = 0;
      }
    });

  const gesture = Gesture.Race(doubleTap, Gesture.Simultaneous(pinch, pan));
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.stage, animatedStyle]}>
        <Image
          accessibilityLabel={accessibilityLabel}
          cachePolicy="memory-disk"
          contentFit="contain"
          source={{ uri }}
          style={styles.image}
        />
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Full-screen view of the model's single photo with pinch to zoom, drag while zoomed and double tap
 * to zoom in and out. The photo is shown as it is (never cropped).
 */
export function ImageZoomModal({
  uri,
  visible,
  onClose,
  accessibilityLabel,
}: {
  uri: string;
  visible: boolean;
  onClose: () => void;
  accessibilityLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={visible}>
      <GestureHandlerRootView style={styles.backdrop}>
        <ZoomStage accessibilityLabel={accessibilityLabel} uri={uri} />
        <Pressable
          accessibilityLabel="Cerrar imagen"
          accessibilityRole="button"
          hitSlop={8}
          onPress={onClose}
          style={[styles.close, { top: insets.top + 12 }]}
        >
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={[styles.hint, { bottom: insets.bottom + 18 }]}>Pellizca o toca dos veces para acercar</Text>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.92)" },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%" },
  close: {
    position: "absolute",
    right: 16,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  hint: { position: "absolute", alignSelf: "center", color: "rgba(255, 255, 255, 0.7)", fontSize: 12 },
});
