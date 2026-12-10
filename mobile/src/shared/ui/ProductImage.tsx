import { useState } from "react";
import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { radius } from "../config/theme";
import { useThemedStyles, type ColorTokens } from "../config/ThemeProvider";

// imageSurface is a light neutral in both themes, so the placeholder icon needs a darker gray than `muted`.
const PLACEHOLDER_ICON = "#6B7280";

type Size = "fill" | "thumb" | "card" | "hero";

const SIZES: Record<Exclude<Size, "fill">, ViewStyle> = {
  thumb: { width: 64, height: 64 },
  card: { width: 84, height: 104 },
  hero: { width: "100%", aspectRatio: 4 / 3 },
};

/**
 * The single place where a model photo is drawn: original aspect ratio (`contain`, never cropped),
 * a neutral container so white photo backgrounds blend in both themes, a skeleton while loading and
 * a laptop icon when there is no photo or it fails. Uses expo-image: disk and memory cache plus a short fade-in.
 * `fill` takes the size of the parent box.
 */
export function ProductImage({
  uri,
  size = "card",
  accessibilityLabel,
  style,
}: {
  uri?: string | null;
  size?: Size;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(uri) && !failed;
  const iconSize = size === "hero" ? 64 : size === "thumb" ? 26 : 34;

  return (
    <View style={[styles.box, size === "fill" ? styles.fill : SIZES[size], style]}>
      {showImage ? (
        <>
          {!loaded ? <View style={styles.skeleton} /> : null}
          <Image
            accessibilityLabel={accessibilityLabel}
            onError={() => setFailed(true)}
            onLoad={() => setLoaded(true)}
            cachePolicy="memory-disk"
            contentFit="contain"
            source={{ uri: uri as string }}
            transition={200}
            style={styles.image}
          />
        </>
      ) : (
        <Ionicons name="laptop-outline" size={iconSize} color={PLACEHOLDER_ICON} />
      )}
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    box: {
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderRadius: radius.md,
      backgroundColor: colors.imageSurface,
    },
    fill: { width: "100%", height: "100%" },
    image: { width: "100%", height: "100%" },
    skeleton: { ...StyleSheet.absoluteFill, backgroundColor: colors.skeleton },
  });
