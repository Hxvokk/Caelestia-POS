import type { ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Path } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { spacing } from "../../../shared/config/theme";
import { useColors, useGradients, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { GradientBackground } from "../../../shared/ui/GradientBackground";
import { AnimatedCounter } from "../../../shared/ui/AnimatedCounter";
import { CelestialHeader } from "../../../shared/ui/CelestialHeader";
import { PrimaryButton } from "../../../shared/ui/PrimaryButton";

export { CaelestiaBrand } from "../../../shared/ui/CaelestiaBrand";

export function BrandHeader({
  title,
  subtitle,
  action,
  onBack,
  variant = "orbital",
  soft = true,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  onBack?: () => void;
  /** Header background family: "planet" (home, catalog, history) or "orbital" (everything else). */
  variant?: "planet" | "orbital";
  /** Reduced decorative intensity for forms and secondary screens. */
  soft?: boolean;
}) {
  return (
    <CelestialHeader
      action={action}
      onBack={onBack}
      soft={soft}
      subtitle={subtitle}
      title={title}
      variant={variant}
    />
  );
}

export function HomeFrame({
  children,
  promoState = "normal",
}: {
  children: ReactNode;
  promoState?: "normal" | "loading" | "hidden";
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader soft={false} subtitle="Gestiona tu punto de venta" title="Inicio" variant="planet" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {promoState === "normal" ? <PromoBanner /> : null}
        {promoState === "loading" ? <PromoSkeleton /> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function PromoBanner() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.promo}>
      <View pointerEvents="none" style={styles.promoArtwork}>
        <View style={styles.promoOrb} />
        <View style={styles.promoFacet} />
      </View>
      <View style={styles.promoCopy}>
        <Text style={styles.promoTitle}>Consulta y vende laptops fácilmente</Text>
        <Text style={styles.promoDescription}>
          Catálogo, carrito y ventas en un solo lugar.
        </Text>
      </View>
      <View style={styles.laptopIllustration}>
        <View style={styles.laptopHalo} />
        <Ionicons name="laptop-outline" size={72} color={colors.accent} />
        <View style={styles.laptopGlow} />
      </View>
    </View>
  );
}

export function HomeSectionTitle({ children, icon }: { children: string; icon?: React.ComponentProps<typeof Ionicons>["name"] }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (!icon) return <Text style={styles.sectionTitle}>{children}</Text>;
  return (
    <View style={styles.sectionTitleRow}>
      <Ionicons name={icon} size={22} color={colors.accentText} />
      <Text style={styles.sectionTitle}>{children}</Text>
    </View>
  );
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Main metric of the home: full-width card with a deep blue gradient and faint orbital curves. */
export function HomeHeroMetric({
  title,
  value,
  format,
  description,
  icon,
  onPress,
}: {
  title: string;
  value: number;
  format?: (current: number) => string;
  description: string;
  icon: IconName;
  onPress?: () => void;
}) {
  const colors = useColors();
  const gradients = useGradients();
  const styles = useThemedStyles(createStyles);
  const body = (
    <>
      <GradientBackground colors={gradients.featuredCard} horizontal={false} />
      <View pointerEvents="none" style={styles.heroArtwork}>
        <Svg height="100%" preserveAspectRatio="none" viewBox="0 0 300 140" width="100%">
          <Path d="M120 150C190 70 250 40 310 10" fill="none" opacity={0.3} stroke={colors.headerArc} strokeWidth={1} />
          <Path d="M170 150C230 90 270 70 310 50" fill="none" opacity={0.2} stroke={colors.headerArc} strokeWidth={1.4} />
        </Svg>
      </View>
      <View style={styles.heroHead}>
        <View style={styles.heroIcon}>
          <Ionicons name={icon} size={20} color={colors.accentText} />
        </View>
        <Text style={styles.heroTitle}>{title}</Text>
      </View>
      <AnimatedCounter format={format} style={styles.heroValue} value={value} />
      <Text style={styles.heroDescription}>{description}</Text>
    </>
  );
  if (!onPress) return <View style={styles.heroCard}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.heroCard, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** Small centered metric (icon, figure and label), two per row. */
export function HomeCompactMetric({
  label,
  value,
  icon,
  tone,
  onPress,
}: {
  label: string;
  value: number;
  icon: IconName;
  tone: "info" | "success";
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const iconColor = tone === "success" ? colors.success : colors.primary;
  const body = (
    <>
      <View style={[styles.compactIcon, tone === "success" ? styles.compactIconSuccess : styles.compactIconInfo]}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>
      <AnimatedCounter style={styles.compactValue} value={value} />
      <Text style={styles.compactLabel}>{label}</Text>
    </>
  );
  if (!onPress) return <View style={styles.compactCard}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.compactCard, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** Metric shown as a row with a chevron, for figures that lead to a list. */
export function HomeRowMetric({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: number;
  icon: IconName;
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const body = (
    <>
      <View style={[styles.compactIcon, styles.compactIconInfo]}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <AnimatedCounter style={styles.rowValue} value={value} />
        <Text style={styles.compactLabel}>{label}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.muted} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.rowCard}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.rowCard, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

export function HomeActionCard({
  icon,
  title,
  description,
  onPress,
  style,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  onPress: () => void;
  style?: ViewStyle;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionCard, style, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={27} color={colors.primary} />
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDescription}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

export function HomeErrorState({
  message,
  onRetry,
  title = "No se pudo cargar el inicio",
}: {
  message: string;
  onRetry: () => void;
  title?: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.errorState}>
      <View style={styles.errorIcon}>
        <Ionicons name="laptop-outline" size={58} color={colors.muted} />
        <View style={styles.errorBadge}>
          <Ionicons name="alert" size={17} color={colors.onPrimary} />
        </View>
      </View>
      <Text style={styles.errorTitle}>{title}</Text>
      <Text style={styles.errorDescription}>{message}</Text>
      <PrimaryButton icon="refresh" label="Reintentar" onPress={onRetry} style={styles.retryButton} />
    </View>
  );
}

export function HomeSkeleton({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.skeletonContent}>
      {children}
      <View style={styles.skeletonRow}>
        <View style={styles.skeletonMetric} />
        <View style={styles.skeletonMetric} />
      </View>
      <View style={styles.skeletonRow}>
        <View style={styles.skeletonMetric} />
        <View style={styles.skeletonMetric} />
      </View>
    </View>
  );
}

function PromoSkeleton() {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.promoSkeleton}>
      <View style={styles.skeletonCopy}>
        <View style={styles.skeletonLineWide} />
        <View style={styles.skeletonLineMedium} />
        <View style={styles.skeletonLineShort} />
      </View>
      <View style={styles.skeletonImage} />
    </View>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.headerBackground },
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.screenBackground,
  },
  promo: {
    position: "relative",
    minHeight: 148,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    overflow: "hidden",
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.indigo,
  },
  promoArtwork: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    borderRadius: 18,
  },
  promoOrb: {
    position: "absolute",
    right: -72,
    bottom: -138,
    width: 240,
    height: 230,
    borderRadius: 130,
    backgroundColor: colors.primary,
    opacity: 0.45,
  },
  promoFacet: {
    position: "absolute",
    top: -102,
    right: 82,
    width: 96,
    height: 260,
    borderRadius: 80,
    backgroundColor: colors.indigoLight,
    opacity: 0.7,
    transform: [{ rotate: "34deg" }],
  },
  promoCopy: { flex: 1, gap: spacing.sm },
  promoTitle: { color: colors.onPrimary, fontSize: 19, fontWeight: "800", lineHeight: 24 },
  promoDescription: { color: "#E5E9FF", fontSize: 13, lineHeight: 18 },
  laptopIllustration: {
    position: "relative",
    width: 86,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  laptopHalo: {
    position: "absolute",
    width: 82,
    height: 82,
    borderRadius: 45,
    backgroundColor: colors.accent,
    opacity: 0.12,
  },
  laptopGlow: {
    position: "absolute",
    right: 0,
    bottom: 4,
    width: 62,
    height: 12,
    borderRadius: 20,
    backgroundColor: colors.primary,
    opacity: 0.42,
  },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: "800" },
  heroCard: {
    gap: spacing.xs,
    overflow: "hidden",
    padding: spacing.lg,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroArtwork: { ...StyleSheet.absoluteFill },
  heroHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  heroIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.blueBackground },
  heroTitle: { color: colors.muted, fontSize: 15, fontWeight: "700" },
  heroValue: { color: colors.text, fontSize: 36, fontWeight: "800", marginTop: spacing.xs },
  heroDescription: { color: colors.muted, fontSize: 13 },
  compactCard: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surfaceElevated,
  },
  compactIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14 },
  compactIconInfo: { backgroundColor: colors.blueBackground },
  compactIconSuccess: { backgroundColor: colors.successBackground },
  compactValue: { color: colors.text, fontSize: 26, fontWeight: "800" },
  compactLabel: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surfaceElevated,
  },
  rowCopy: { flex: 1 },
  rowValue: { color: colors.text, fontSize: 24, fontWeight: "800" },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  actionCard: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.surface,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  actionDescription: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  pressed: { opacity: 0.72 },
  errorState: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  errorIcon: { position: "relative", padding: spacing.md },
  errorBadge: {
    position: "absolute",
    right: 9,
    top: 9,
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primaryDark,
  },
  errorTitle: { color: colors.text, fontSize: 19, fontWeight: "800", textAlign: "center" },
  errorDescription: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center" },
  retryButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    alignSelf: "stretch",
    marginTop: spacing.sm,
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  retryText: { color: colors.onPrimary, fontSize: 15, fontWeight: "800" },
  skeletonContent: { gap: spacing.md },
  promoSkeleton: {
    minHeight: 148,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.skeleton,
  },
  skeletonCopy: { flex: 1, gap: spacing.sm },
  skeletonLineWide: {
    width: "90%",
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.skeletonStrong,
  },
  skeletonLineMedium: {
    width: "78%",
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.skeletonStrong,
  },
  skeletonLineShort: {
    width: "58%",
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.skeletonStrong,
  },
  skeletonImage: {
    width: 74,
    height: 74,
    borderRadius: 14,
    backgroundColor: colors.skeletonStrong,
  },
  skeletonRow: { flexDirection: "row", gap: spacing.md },
  skeletonMetric: {
    flex: 1,
    height: 138,
    borderRadius: 15,
    backgroundColor: colors.skeleton,
  },
});
