import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { spacing } from "../config/theme";
import { useColors, useThemePreference, useThemedStyles, type ColorTokens } from "../config/ThemeProvider";
import { CaelestiaBrand } from "./CaelestiaBrand";

const IMAGES = {
  planet: {
    dark: require("../../../assets/headers/planet_horizon_dark.webp"),
    light: require("../../../assets/headers/planet_horizon_light.webp"),
  },
  orbital: {
    dark: require("../../../assets/headers/orbital_curves_dark.webp"),
    light: require("../../../assets/headers/orbital_curves_light.webp"),
  },
};

const FADE_HEIGHT = 36;

/**
 * Shared screen header: the Caelestia logo with the profile button, then the page title (with the back
 * button when there is one). The background is a decorative WebP cropped to fill the header and anchored to the right; the bottom edge fades into the screen background so there is no visible seam.
 * `action` replaces the profile button (null hides it).
 */
export function CelestialHeader({
  title,
  subtitle,
  variant = "orbital",
  soft = false,
  onBack,
  action,
}: {
  title: string;
  subtitle?: string;
  variant?: "planet" | "orbital";
  soft?: boolean;
  onBack?: () => void;
  action?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const colors = useColors();
  const { scheme } = useThemePreference();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.header}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <Image
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition={variant === "planet" && width >= 600 ? "right" : "right top"}
          source={IMAGES[variant][scheme]}
          style={StyleSheet.absoluteFill}
        />
        {soft ? <View style={[StyleSheet.absoluteFill, styles.softVeil]} /> : null}
        <Svg height={FADE_HEIGHT} style={styles.fade} width="100%">
          <Defs>
            <LinearGradient id="header-fade" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={colors.screenBackground} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.screenBackground} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#header-fade)" height={FADE_HEIGHT} width="100%" x={0} y={0} />
        </Svg>
      </View>

      <View style={styles.brandRow}>
        <CaelestiaBrand />
        {action !== undefined ? (
          action
        ) : (
          <Pressable
            accessibilityLabel="Abrir perfil"
            accessibilityRole="button"
            onPress={() => router.push("/profile")}
            style={styles.roundButton}
          >
            <Ionicons name="person-outline" size={23} color={colors.headerText} />
          </Pressable>
        )}
      </View>

      <View style={styles.titleRow}>
        {onBack ? (
          <Pressable
            accessibilityLabel="Volver"
            accessibilityRole="button"
            onPress={onBack}
            style={styles.roundButton}
          >
            <Ionicons name="arrow-back" size={23} color={colors.headerText} />
          </Pressable>
        ) : null}
        <View style={styles.titleCopy}>
          <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorTokens) =>
  StyleSheet.create({
    header: {
      overflow: "hidden",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      backgroundColor: colors.headerBackground,
    },
    softVeil: { backgroundColor: colors.headerBackground, opacity: 0.45 },
    fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
    brandRow: { flexDirection: "row", alignItems: "center" },
    roundButton: {
      width: 42,
      height: 42,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 21,
      backgroundColor: colors.headerButton,
    },
    titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
    titleCopy: { flex: 1, minWidth: 0, gap: 2 },
    title: { color: colors.headerText, fontSize: 28, fontWeight: "800" },
    subtitle: { color: colors.headerMuted, fontSize: 15 },
  });
