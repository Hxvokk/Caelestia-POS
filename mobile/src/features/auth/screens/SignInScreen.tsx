import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Animated, Easing, Keyboard, Platform, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemePreference, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { supabase } from "../../../shared/auth/supabase";
import { CaelestiaBrand } from "../../inventory/components/HomeDashboardUI";
import { BlackHoleBackground } from "../components/BlackHoleBackground";
import { heroVisible } from "../utils/heroLayout";
import { useReducedMotion } from "../../../shared/hooks/useReducedMotion";
import { useSessionStore } from "../store/sessionStore";
import { PrimaryButton } from "../../../shared/ui/PrimaryButton";

const signInSchema = z.object({
  email: z.email("Escribe un correo válido."),
  password: z.string().min(1, "Escribe tu contraseña."),
});

type SignInValues = z.infer<typeof signInSchema>;

export function SignInScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const wide = width >= 600;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  // Free space above the form: the illustration fills it, shrinks with the keyboard and hides when too small.
  const [hero, setHero] = useState({ width: 0, height: 0 });
  const artVisible = heroVisible(hero);
  const [focused, setFocused] = useState<"email" | "password" | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const password = useRef<React.ComponentRef<typeof TextInput>>(null);
  const email = useRef<React.ComponentRef<typeof TextInput>>(null);
  const button = useRef<React.ComponentRef<typeof View>>(null);
  const offset = useRef(0);
  const revealForm = () => {
    const field = password.current?.isFocused() ? password.current : email.current;
    if (!field?.isFocused()) return;
    scroll.current?.measureInWindow((_x, top, _w, available) => {
      field.measureInWindow((_fx, fieldTop) => {
        button.current?.measureInWindow((_bx, buttonTop, _bw, buttonHeight) => {
          const delta = Math.min(buttonTop + buttonHeight + 8 - top - available, fieldTop - top - 8);
          if (delta > 0) scroll.current?.scrollTo({ y: offset.current + delta, animated: false });
        });
      });
    });
  };
  useEffect(() => {
    if (!keyboardOpen) return;
    const frame = requestAnimationFrame(revealForm);
    return () => cancelAnimationFrame(frame);
  }, [keyboardOpen]);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const reduceMotion = useReducedMotion();
  const { scheme } = useThemePreference();
  const [entry] = useState(() => new Animated.Value(0));

  // Short fade-and-rise of the form; it never blocks touches and is skipped with reduced motion.
  useEffect(() => {
    if (reduceMotion) {
      entry.setValue(1);
      return;
    }
    const animation = Animated.timing(entry, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, entry]);
  const signInNotice = useSessionStore((state) => state.signInNotice);
  const setSignInNotice = useSessionStore((state) => state.setSignInNotice);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const signIn = async ({ email, password }: SignInValues) => {
    if (!supabase) {
      setRequestError("Falta configurar la conexión pública de Supabase en .env.local.");
      return;
    }

    setIsSubmitting(true);
    setRequestError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setRequestError("No se pudo iniciar sesión. Revisa tus datos y que tu cuenta esté activa.");
      } else {
        setSignInNotice(null);
      }
    } catch {
      setRequestError("No se pudo iniciar sesión. Revisa tus datos y que tu cuenta esté activa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const brand = (
    <CaelestiaBrand
      accentColor={scheme === "light" ? colors.primary : undefined}
      inline
      scale={keyboardOpen ? 1 : 1.5}
      textColor={colors.text}
    />
  );
  const cornerBrand = keyboardOpen && artVisible;
  // On phones the keyboard leaves no room for the art: the logo stays pinned above the scrolling form instead.
  const pinnedBrand = keyboardOpen && !artVisible;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          {pinnedBrand ? <View style={styles.pinnedBrand}>{brand}</View> : null}
          <ScrollView
            ref={scroll}
            onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
            scrollEventThrottle={16}
            onLayout={() => { if (keyboardOpen) revealForm(); }}
            contentContainerStyle={[styles.content, keyboardOpen && styles.contentCompact]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.hero, pinnedBrand && styles.heroCollapsed]} onLayout={({ nativeEvent: { layout } }) => setHero({ width: layout.width, height: layout.height })}>
              {artVisible ? <BlackHoleBackground frame={hero} /> : null}
              {cornerBrand ? <View style={styles.cornerBrand}>{brand}</View> : null}
            </View>

            {cornerBrand || pinnedBrand ? null : (
              <View style={styles.brandBlock}>
                {brand}
              </View>
            )}

            <Animated.View
              style={[
                styles.card,
                wide && styles.cardWide,
                keyboardOpen && styles.cardCompact,
                { opacity: entry, transform: [{ translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
              ]}
            >
              <Text accessibilityRole="header" style={styles.title}>Inicia sesión</Text>
              <Text style={styles.subtitle}>Accede con tu cuenta de la tienda.</Text>

              {signInNotice ? (
                <Text accessibilityRole="alert" style={styles.notice}>
                  {signInNotice}
                </Text>
              ) : null}
              <View style={[styles.labelRow, styles.firstLabel, keyboardOpen && styles.firstLabelCompact]}>
                <Ionicons name="mail" size={20} color={colors.primary} />
                <Text style={styles.label}>Correo electrónico</Text>
              </View>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    ref={email}
                    accessibilityLabel="Correo electrónico"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    keyboardType="email-address"
                    onBlur={() => { onBlur(); setFocused(null); }}
                    onChangeText={onChange}
                    onFocus={() => setFocused("email")}
                    placeholder="nombre@tienda.com"
                    placeholderTextColor={colors.muted}
                    submitBehavior="submit"
                    onSubmitEditing={() => password.current?.focus()}
                    returnKeyType="next"
                    style={[styles.input, focused === "email" && styles.inputFocused, errors.email && styles.inputError]}
                    value={value}
                  />
                )}
              />
              {errors.email ? <Text style={styles.fieldError}>{errors.email.message}</Text> : null}

              <View style={[styles.labelRow, styles.passwordLabel]}>
                <Ionicons name="lock-closed" size={20} color={colors.primary} />
                <Text style={styles.label}>Contraseña</Text>
              </View>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View style={[styles.passwordBox, focused === "password" && styles.inputFocused, errors.password && styles.inputError]}>
                    <TextInput
                      ref={password}
                      accessibilityLabel="Contraseña"
                      autoCapitalize="none"
                      autoComplete="current-password"
                      onBlur={() => { onBlur(); setFocused(null); }}
                      onChangeText={onChange}
                      onFocus={() => setFocused("password")}
                      onSubmitEditing={() => void handleSubmit(signIn)()}
                      placeholder="Tu contraseña"
                      placeholderTextColor={colors.muted}
                      returnKeyType="go"
                      secureTextEntry={!showPassword}
                      style={styles.passwordInput}
                      value={value}
                    />
                    <Pressable
                      accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                      accessibilityRole="button"
                      hitSlop={12}
                      onPress={() => setShowPassword((visible) => !visible)}
                    >
                      <Ionicons name={showPassword ? "eye-outline" : "eye-off-outline"} size={22} color={colors.muted} />
                    </Pressable>
                  </View>
                )}
              />
              {errors.password ? <Text style={styles.fieldError}>{errors.password.message}</Text> : null}

              {requestError ? (
                <Text accessibilityRole="alert" style={styles.requestError}>
                  {requestError}
                </Text>
              ) : null}

              <View ref={button} collapsable={false}>
                <PrimaryButton
                  label={isSubmitting ? "Conectando…" : "Iniciar sesión"}
                  loading={isSubmitting}
                  onPress={() => void handleSubmit(signIn)()}
                  style={styles.button}
                />
              </View>
              {keyboardOpen ? null : (
                <View style={styles.footnoteRow}>
                  <Ionicons name="shield-checkmark-outline" size={22} color={colors.muted} />
                  <Text style={styles.footnote}>Acceso exclusivo para personal autorizado</Text>
                </View>
              )}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  // The hero takes whatever height the form leaves free, so the keyboard shrinks it instead of hiding the form.
  content: { flexGrow: 1, paddingBottom: spacing.lg },
  contentCompact: { paddingBottom: spacing.sm },
  hero: { flexGrow: 1, flexShrink: 1, minHeight: 0, overflow: "hidden" },
  heroCollapsed: { flexGrow: 0 },
  pinnedBrand: { alignItems: "center", paddingTop: spacing.sm, paddingBottom: spacing.xs },
  cardCompact: { paddingVertical: spacing.md },
  firstLabelCompact: { marginTop: spacing.md },
  cornerBrand: { position: "absolute", top: spacing.md, left: spacing.lg, right: spacing.lg },
  brandBlock: { alignItems: "center", gap: 6, paddingVertical: spacing.md },
  card: {
    marginHorizontal: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    backgroundColor: `${colors.surface}EB`,
  },
  cardWide: { width: "100%", maxWidth: 520, alignSelf: "center" },
  title: { color: colors.text, fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { marginTop: 4, color: colors.muted, fontSize: 15, lineHeight: 22 },
  firstLabel: { marginTop: spacing.lg },
  notice: { marginTop: spacing.sm, color: colors.success, fontSize: 14, fontWeight: "700", lineHeight: 20 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  label: { color: colors.text, fontSize: 15, fontWeight: "700" },
  passwordLabel: { marginTop: spacing.md },
  input: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: `${colors.background}99`,
    color: colors.text,
    fontSize: 16,
  },
  passwordBox: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: `${colors.background}99`,
  },
  passwordInput: { flex: 1, color: colors.text, fontSize: 16 },
  inputFocused: { borderColor: colors.accent },
  inputError: { borderColor: colors.danger },
  fieldError: { marginTop: 5, color: colors.danger, fontSize: 13 },
  requestError: { marginTop: spacing.md, color: colors.danger, fontSize: 14, lineHeight: 20 },
  button: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.lg,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  footnoteRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.md },
  footnote: { flexShrink: 1, color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: "center" },
});
