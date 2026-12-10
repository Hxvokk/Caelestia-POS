import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../shared/auth/supabase";
import { spacing } from "../../../shared/config/theme";
import {
  useColors,
  useThemePreference,
  useThemedStyles,
  type ColorTokens,
  type ThemePreference,
} from "../../../shared/config/ThemeProvider";
import { BrandHeader } from "../../inventory/components/HomeDashboardUI";
import { useSessionStore } from "../store/sessionStore";

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { value: "light", label: "Claro", icon: "sunny-outline" },
  { value: "dark", label: "Oscuro", icon: "moon-outline" },
  { value: "system", label: "Sistema", icon: "phone-portrait-outline" },
];

// Initials from the account e-mail ("user@user.com" -> "US"); there is no name in the account data.
function initialsOf(email: string | undefined): string | null {
  const letters = (email?.split("@")[0] ?? "").replace(/[^\p{L}]/gu, "");
  return letters.length > 0 ? letters.slice(0, 2).toUpperCase() : null;
}

export function ProfileScreen({ showBack = true }: { showBack?: boolean } = {}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const currentUser = useSessionStore((state) => state.currentUser);
  const email = useSessionStore((state) => state.session?.user.email);
  const { preference, setPreference } = useThemePreference();
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const roleLabel =
    currentUser?.role === "administrador"
      ? "Administrador"
      : currentUser?.role === "vendedor"
        ? "Vendedor"
        : "Usuario autenticado";

  const signOut = async () => {
    if (!supabase) {
      setError("Falta configurar la conexión con Supabase.");
      return;
    }

    setIsSigningOut(true);
    setError(null);
    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) {
        setError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
        setIsSigningOut(false);
      }
    } catch {
      setError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
      setIsSigningOut(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <BrandHeader
        action={null}
        onBack={showBack ? () => router.back() : undefined}
        soft={false}
        title="Perfil"
      />
      <View style={styles.body}>
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.content}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <View style={styles.avatar}>
              {initialsOf(email) ? (
                <Text style={styles.avatarText}>{initialsOf(email)}</Text>
              ) : (
                <Ionicons name="person" size={34} color={colors.primary} />
              )}
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Mi cuenta</Text>
              <Text style={styles.subtitle}>Gestiona la información de tu cuenta en Caelestia POS.</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Datos de la cuenta</Text>
          <View style={styles.infoCard}>
            {email ? (
              <>
                <View style={styles.infoRow}>
                  <Ionicons name="mail-outline" size={26} color={colors.primary} />
                  <View style={styles.infoCopy}>
                    <Text style={styles.infoLabel}>Correo electrónico</Text>
                    <Text style={styles.infoValue}>{email}</Text>
                  </View>
                </View>
                <View style={styles.divider} />
              </>
            ) : null}
            <View style={styles.infoRow}>
              <Ionicons name="shield-checkmark-outline" size={26} color={colors.primary} />
              <View style={styles.infoCopy}>
                <Text style={styles.infoLabel}>Rol</Text>
                <Text style={styles.infoValue}>{roleLabel}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Apariencia</Text>
          <View style={styles.themeRow}>
            <View accessibilityRole="radiogroup" style={styles.segment}>
              {THEME_OPTIONS.map((option) => {
                const active = preference === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setPreference(option.value)}
                    style={[styles.segmentOption, active && styles.segmentOptionActive]}
                  >
                    <Ionicons name={option.icon} size={17} color={active ? colors.onPrimary : colors.muted} />
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Text style={styles.sectionTitle}>Seguridad</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/change-password")}
            style={({ pressed }) => [styles.securityRow, pressed && styles.pressed]}
          >
            <Ionicons name="lock-closed-outline" size={26} color={colors.primary} />
            <Text style={styles.securityText}>Cambiar contraseña</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>

        </ScrollView>

        <View style={styles.footer}>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={isSigningOut}
            onPress={() => void signOut()}
            style={({ pressed }) => [
              styles.signOutButton,
              isSigningOut && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="log-out-outline" size={22} color={colors.danger} />
            <Text style={styles.signOutText}>
              {isSigningOut ? "Cerrando sesión…" : "Cerrar sesión"}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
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
  content: { gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.sm },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headerCopy: { flex: 1, gap: 2 },
  avatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.blueBackground,
  },
  avatarText: { color: colors.accentText, fontSize: 22, fontWeight: "800" },
  title: { color: colors.text, fontSize: 22, fontWeight: "800" },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  sectionTitle: { marginTop: spacing.xs, color: colors.text, fontSize: 16, fontWeight: "800" },
  infoCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.blueBackground,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  infoCopy: { flex: 1, gap: 2 },
  infoLabel: { color: colors.muted, fontSize: 13 },
  infoValue: { color: colors.text, fontSize: 16, fontWeight: "800" },
  divider: { height: 1, backgroundColor: colors.border },
  themeRow: { borderRadius: 14, backgroundColor: colors.blueBackground, padding: 4 },
  segment: { flexDirection: "row", gap: 4 },
  segmentOption: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 11,
  },
  segmentOptionActive: { backgroundColor: colors.primary },
  segmentText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  segmentTextActive: { color: colors.onPrimary },
  securityRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.indigoBackground,
  },
  securityText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "800" },
  footer: {
    gap: spacing.xs,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger, fontSize: 13 },
  signOutButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: `${colors.danger}99`,
    borderRadius: 12,
    backgroundColor: colors.dangerBackground,
  },
  signOutText: { color: colors.danger, fontSize: 16, fontWeight: "800" },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.75 },
});
