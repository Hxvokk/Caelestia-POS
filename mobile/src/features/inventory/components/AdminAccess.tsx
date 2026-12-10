import { useEffect, useState, type ReactNode } from "react";
import {
  Platform,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { useAdministratorAccess } from "../hooks/useAdministratorAccess";
import { BrandHeader } from "./HomeDashboardUI";
import { ProductImage } from "../../../shared/ui/ProductImage";

export type AdminIcon = React.ComponentProps<typeof Ionicons>["name"];

const MONOGRAM_COLORS = ["#174BD8", "#4F46E5", "#0E7490", "#047857", "#B45309", "#9333EA"];

function monogramColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return MONOGRAM_COLORS[hash % MONOGRAM_COLORS.length];
}

function monogramLetters(name: string): string {
  const letters = name.trim().replace(/[^\p{L}\p{N}]/gu, "");
  return (letters.slice(0, 2) || "?").toLocaleUpperCase("es-MX");
}

/** Colored initials used as a brand mark when the brand has no logo. */
export function AdminMonogram({ name, size = 46 }: { name: string; size?: number }) {
  const colors = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: size / 3,
        backgroundColor: monogramColor(name || "?"),
      }}
    >
      <Text style={{ color: colors.onPrimary, fontSize: size * 0.38, fontWeight: "800" }}>
        {monogramLetters(name)}
      </Text>
    </View>
  );
}

export function AdminGuard({ children }: { children: ReactNode }) {
  const { isChecking, isAdministrator } = useAdministratorAccess();
  if (isChecking) {
    return (
      <AdminShell title="Administración">
        <AdminLoading title="Verificando permisos…" description="Un momento, por favor." />
      </AdminShell>
    );
  }
  if (!isAdministrator) {
    return (
      <AdminShell title="Administración">
        <AdminState
          badge="lock-closed"
          description="Tu cuenta no tiene permiso para administrar el inventario."
          title="Acceso solo para administrador"
        />
      </AdminShell>
    );
  }
  return children;
}

function AdminShell({
  title,
  children,
  showBack = true,
}: {
  title: string;
  children: ReactNode;
  showBack?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader action={null} onBack={showBack ? goBack : undefined} title={title} />
      <View style={styles.body}>{children}</View>
    </SafeAreaView>
  );
}

export function AdminPage({
  title,
  children,
  showBack = true,
  footer,
  scroll = true,
}: {
  title: string;
  children: ReactNode;
  showBack?: boolean;
  footer?: ReactNode;
  scroll?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <AdminShell showBack={showBack} title={title}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          {footer}
        </View>
      ) : null}
    </AdminShell>
  );
}

export function AdminHero({
  icon,
  title,
  description,
  sparkle = false,
  monogram,
  imageUrl,
}: {
  icon: AdminIcon;
  title: string;
  description?: string;
  sparkle?: boolean;
  monogram?: string;
  imageUrl?: string | null;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.hero}>
      <View style={[styles.heroIcon, imageUrl ? styles.heroImageBox : null]}>
        {imageUrl ? (
          <Image resizeMode="contain" source={{ uri: imageUrl }} style={styles.heroImage} />
        ) : monogram !== undefined ? (
          <AdminMonogram name={monogram} size={64} />
        ) : (
          <Ionicons name={icon} size={44} color={colors.primary} />
        )}
        {sparkle ? (
          <Ionicons name="sparkles" size={18} color={colors.accent} style={styles.heroSparkle} />
        ) : null}
      </View>
      <Text style={styles.heroTitle}>{title}</Text>
      {description ? <Text style={styles.heroDescription}>{description}</Text> : null}
    </View>
  );
}

/** Compact block with labeled figures, e.g. "Stock actual" and its count, separated by thin lines. */
export function AdminStatsBox({ stats }: { stats: { label: string; value: string }[] }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.statsBox}>
      {stats.map((stat, index) => (
        <View key={stat.label} style={styles.statsCellWrap}>
          {index > 0 ? <View style={styles.statsDivider} /> : null}
          <View style={styles.statsCell}>
            <Text style={styles.statsLabel}>{stat.label}</Text>
            <Text style={styles.statsValue}>{stat.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function AdminListRow({
  icon,
  imageUrl,
  largeImage = false,
  monogram,
  title,
  subtitle,
  specs,
  eyebrow,
  badge,
  footer,
  right,
  onPress,
  monospaceTitle = false,
}: {
  icon: AdminIcon;
  imageUrl?: string | null;
  /** Bigger photo box, same size as the catalog cards. */
  largeImage?: boolean;
  monogram?: string;
  title: string;
  subtitle?: string;
  specs?: { icon: AdminIcon; text: string }[];
  /** Small label shown above the title, e.g. the brand. */
  eyebrow?: string;
  /** Full-width block under the row, e.g. a stats box. */
  footer?: ReactNode;
  /** Serial numbers and similar identifiers: monospace and never truncated. */
  monospaceTitle?: boolean;
  badge?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const main = (
    <>
      <View
        style={[
          styles.rowIcon,
          imageUrl ? styles.rowImageBox : monogram !== undefined ? styles.rowMonogramBox : null,
          imageUrl && largeImage ? styles.rowImageLarge : null,
        ]}
      >
        {imageUrl ? (
          <ProductImage size="fill" uri={imageUrl} />
        ) : monogram !== undefined ? (
          <AdminMonogram name={monogram} size={46} />
        ) : (
          <Ionicons name={icon} size={24} color={colors.primary} />
        )}
      </View>
      <View style={styles.rowCopy}>
        {eyebrow ? (
          <View style={styles.rowEyebrow}>
            <Text numberOfLines={1} style={styles.rowEyebrowText}>
              {eyebrow}
            </Text>
          </View>
        ) : null}
        <Text numberOfLines={monospaceTitle ? undefined : 2} style={[styles.rowTitle, monospaceTitle && styles.rowTitleMono]}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
        {specs?.map((spec) => (
          <View key={spec.icon} style={styles.rowSpec}>
            <Ionicons name={spec.icon} size={15} color={colors.muted} />
            <Text style={styles.rowSpecText}>{spec.text}</Text>
          </View>
        ))}
        {badge ? <View style={specs?.length ? styles.rowBadge : undefined}>{badge}</View> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={20} color={colors.muted} /> : null)}
    </>
  );
  const content = footer ? (
    <>
      <View style={styles.rowMain}>{main}</View>
      {footer}
    </>
  ) : (
    main
  );
  if (!onPress) return <View style={[styles.listRow, footer ? styles.listRowStacked : null]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, footer ? styles.listRowStacked : null, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

export function AdminChip({
  label,
  tone = "info",
}: {
  label: string;
  tone?: "info" | "success" | "danger" | "muted";
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.chip, styles[`chip_${tone}`]]}>
      <Text style={[styles.chipText, styles[`chipText_${tone}`]]}>{label}</Text>
    </View>
  );
}

export function AdminSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Selecciona una opción",
  required = false,
  emptyMessage,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  emptyMessage?: string;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={[styles.selectButton, open && styles.selectButtonOpen]}
      >
        <Text numberOfLines={1} style={[styles.selectValue, !selected && styles.selectPlaceholder]}>
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
      </Pressable>
      {open ? (
        <View style={styles.selectList}>
          <ScrollView nestedScrollEnabled style={styles.selectScroll}>
            {options.length === 0 ? (
              <Text style={styles.selectEmpty}>{emptyMessage ?? "No hay opciones disponibles."}</Text>
            ) : (
              options.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={[styles.selectOption, option.value === value && styles.selectOptionActive]}
                >
                  <Text style={[styles.selectOptionText, option.value === value && styles.selectedText]}>
                    {option.label}
                  </Text>
                  {option.value === value ? (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

export function AdminListHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.listHeader}>
      <Text style={styles.listHeaderTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={20} color={colors.onPrimary} />
          <Text style={styles.addButtonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function AdminState({
  badge,
  title,
  description,
  tone = "info",
  children,
}: {
  badge?: AdminIcon;
  title: string;
  description?: string;
  tone?: "info" | "error";
  children?: ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const isError = tone === "error";
  return (
    <View style={styles.stateWrap}>
      <View style={[styles.stateIcon, isError && styles.stateIconError]}>
        <Ionicons
          name="laptop-outline"
          size={58}
          color={isError ? colors.danger : colors.primary}
        />
        {badge ? (
          <View style={[styles.stateBadge, isError && styles.stateBadgeError]}>
            <Ionicons name={badge} size={16} color={colors.onPrimary} />
          </View>
        ) : null}
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      {description ? <Text style={styles.stateDescription}>{description}</Text> : null}
      {children}
    </View>
  );
}

export function AdminLoading({ title, description }: { title: string; description?: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1400,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-120, 260] });

  return (
    <View accessibilityLabel={title} style={styles.stateWrap}>
      <View style={styles.stateIcon}>
        <Ionicons name="laptop-outline" size={58} color={colors.primary} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      {description ? <Text style={styles.stateDescription}>{description}</Text> : null}
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressBar, { transform: [{ translateX }] }]} />
      </View>
    </View>
  );
}

export function AdminPrimaryButton({
  label,
  onPress,
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: AdminIcon;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled && styles.disabledButton,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={21} color={colors.onPrimary} /> : null}
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function AdminSecondaryButton({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: AdminIcon;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={20} color={colors.primary} /> : null}
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function AdminDangerButton({
  label,
  onPress,
  icon = "trash-outline",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  icon?: AdminIcon;
  disabled?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dangerButton,
        disabled && styles.disabledButton,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.danger} />
      <Text style={styles.dangerButtonText}>{label}</Text>
    </Pressable>
  );
}

export function AdminConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Eliminar",
  busyLabel = "Eliminando…",
  icon = "trash-outline",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busyLabel?: string;
  icon?: AdminIcon;
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={visible}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <Pressable
            accessibilityLabel="Cerrar"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onCancel}
            style={styles.modalClose}
          >
            <Ionicons name="close" size={22} color={colors.muted} />
          </Pressable>
          <View style={[styles.modalIcon, tone === "primary" && styles.modalIconPrimary]}>
            <Ionicons name={icon} size={34} color={tone === "primary" ? colors.primary : colors.danger} />
          </View>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onConfirm}
            style={({ pressed }) => [
              styles.modalDanger,
              tone === "primary" && styles.modalPrimary,
              busy && styles.disabledButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={icon} size={20} color={colors.onPrimary} />
            <Text style={styles.primaryButtonText}>{busy ? busyLabel : confirmLabel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onCancel}
            style={({ pressed }) => [styles.secondaryButton, styles.modalCancel, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function AdminField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline = false,
  editable = true,
  secureTextEntry = false,
  required = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numeric" | "decimal-pad" | "number-pad" | "url";
  multiline?: boolean;
  editable?: boolean;
  secureTextEntry?: boolean;
  required?: boolean;
  maxLength?: number;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextInput
        accessibilityLabel={label}
        editable={editable}
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        secureTextEntry={secureTextEntry}
        style={[styles.fieldInput, multiline && styles.multilineInput]}
        value={value}
      />
      {maxLength ? (
        <Text style={styles.counter}>
          {value.length}/{maxLength}
        </Text>
      ) : null}
    </View>
  );
}

export function AdminCard({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.card}>{children}</View>;
}

export function AdminHelperText({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.helperText}>{children}</Text>;
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.headerBackground },
  body: {
    flex: 1,
    overflow: "hidden",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.screenBackground,
  },
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.md, padding: spacing.md, paddingBottom: spacing.lg },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowTitleMono: { fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), fontSize: 15 },
  rowEyebrow: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.blueBackground,
  },
  rowEyebrowText: { color: colors.accentText, fontSize: 11, fontWeight: "800" },
  rowSpec: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  rowSpecText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 16 },
  pressed: { opacity: 0.75 },
  hero: { alignItems: "center", gap: spacing.xs, paddingVertical: spacing.sm },
  heroIcon: {
    width: 130,
    height: 90,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 45,
    backgroundColor: colors.blueBackground,
  },
  heroImageBox: { overflow: "hidden", paddingHorizontal: spacing.md },
  heroImage: { width: "100%", height: 64 },
  heroSparkle: { position: "absolute", top: 10, right: 24 },
  heroTitle: { color: colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" },
  heroDescription: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  rowMain: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  listRowStacked: { flexDirection: "column", alignItems: "stretch" },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  rowIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.blueBackground,
  },
  rowMonogramBox: { backgroundColor: "transparent" },
  rowImageBox: { overflow: "hidden", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  rowImageLarge: { width: 84, height: 104, borderRadius: 12 },
  rowImage: { width: "100%", height: "100%" },
  statsBox: {
    flexDirection: "row",
    paddingVertical: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.surfaceElevated,
  },
  statsCellWrap: { flex: 1, flexDirection: "row", alignItems: "center" },
  statsDivider: { width: 1, alignSelf: "stretch", backgroundColor: colors.border },
  statsCell: { flex: 1, alignItems: "center", gap: 2 },
  statsLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  statsValue: { color: colors.text, fontSize: 15, fontWeight: "800" },
  rowBadge: { marginTop: spacing.sm },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  chip: { alignSelf: "flex-start", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 10 },
  chipText: { fontSize: 11, fontWeight: "800" },
  chip_info: { backgroundColor: colors.indigoBackground },
  chipText_info: { color: colors.indigo },
  chip_success: { backgroundColor: colors.successBackground },
  chipText_success: { color: colors.success },
  chip_danger: { backgroundColor: colors.dangerBackground },
  chipText_danger: { color: colors.danger },
  chip_muted: { backgroundColor: colors.background },
  chipText_muted: { color: colors.muted },
  selectButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  selectButtonOpen: { borderColor: colors.primary },
  selectValue: { flex: 1, color: colors.text, fontSize: 15 },
  selectPlaceholder: { color: colors.muted },
  selectList: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  selectScroll: { maxHeight: 220 },
  selectOption: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  selectOptionActive: { backgroundColor: colors.blueBackground },
  selectOptionText: { flex: 1, color: colors.text, fontSize: 14 },
  selectedText: { color: colors.accentText, fontWeight: "800" },
  selectEmpty: { padding: spacing.md, color: colors.muted, fontSize: 13 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  rowSubtitle: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  listHeaderTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
  addButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  addButtonText: { color: colors.onPrimary, fontSize: 14, fontWeight: "800" },
  stateWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.lg,
  },
  stateIcon: {
    position: "relative",
    width: 150,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 60,
    backgroundColor: colors.blueBackground,
  },
  stateIconError: { backgroundColor: colors.dangerBackground },
  stateBadge: {
    position: "absolute",
    right: 40,
    top: 28,
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primaryDark,
  },
  stateBadgeError: { backgroundColor: colors.danger },
  stateTitle: { color: colors.text, fontSize: 21, fontWeight: "800", textAlign: "center" },
  stateDescription: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: "center" },
  progressTrack: {
    width: "80%",
    height: 8,
    overflow: "hidden",
    borderRadius: 4,
    backgroundColor: colors.blueBackground,
  },
  progressBar: { width: 120, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  primaryButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  disabledButton: { opacity: 0.55 },
  primaryButtonText: { color: colors.onPrimary, fontSize: 16, fontWeight: "800" },
  secondaryButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.blueBackground,
  },
  secondaryButtonText: { color: colors.accentText, fontSize: 16, fontWeight: "800" },
  dangerButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 12,
    backgroundColor: colors.dangerBackground,
  },
  dangerButtonText: { color: colors.danger, fontSize: 16, fontWeight: "800" },
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  modalCard: {
    width: "100%",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  modalClose: { position: "absolute", top: spacing.md, right: spacing.md },
  modalIcon: {
    width: 70,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 35,
    backgroundColor: colors.dangerBackground,
  },
  modalTitle: { color: colors.text, fontSize: 21, fontWeight: "800", textAlign: "center" },
  modalMessage: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center" },
  modalDanger: {
    alignSelf: "stretch",
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
    borderRadius: 12,
    backgroundColor: colors.danger,
  },
  modalIconPrimary: { backgroundColor: colors.blueBackground },
  modalPrimary: { backgroundColor: colors.primary },
  modalCancel: { alignSelf: "stretch" },
  field: { gap: 5 },
  fieldLabel: { color: colors.text, fontSize: 15, fontWeight: "800" },
  required: { color: colors.danger },
  fieldInput: {
    minHeight: 50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 15,
  },
  multilineInput: { minHeight: 96, textAlignVertical: "top" },
  counter: { alignSelf: "flex-end", color: colors.muted, fontSize: 12 },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  helperText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
