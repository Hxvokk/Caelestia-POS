import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { createVendor } from "../../../shared/api/usersApi";
import { spacing } from "../../../shared/config/theme";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import {
  AdminField,
  AdminGuard,
  AdminHero,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
} from "../components/AdminAccess";

export function VendorFormScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/admin/users"));

  const save = async () => {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedName) {
      setError("Escribe el nombre del vendedor.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Escribe un correo válido.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("La contraseña inicial debe tener entre 8 y 128 caracteres.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await createVendor({ name: normalizedName, email: normalizedEmail, password });
      router.dismissTo({ pathname: "/admin/users", params: { created: "1" } });
    } catch (createError) {
      setError(getApiErrorMessage(createError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminGuard>
      <AdminPage
        footer={
          <>
            <AdminPrimaryButton
              disabled={isSaving}
              icon="checkmark"
              label={isSaving ? "Creando cuenta…" : "Guardar"}
              onPress={() => void save()}
            />
            <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
          </>
        }
        title="Nuevo vendedor"
      >
        <AdminHero
          description="Registra una nueva cuenta de vendedor."
          icon="person-add-outline"
          title="Crear vendedor"
        />
        <AdminField
          label="Nombre"
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder="Nombre del vendedor"
          required
          value={name}
        />
        <AdminField
          keyboardType="default"
          label="Correo electrónico"
          onChangeText={(value) => {
            setEmail(value);
            setError(null);
          }}
          placeholder="vendedor@tienda.com"
          required
          value={email}
        />
        <View style={styles.passwordGroup}>
          <Text style={styles.label}>
            Contraseña inicial<Text style={styles.required}> *</Text>
          </Text>
          <View style={styles.passwordBox}>
            <TextInput
              accessibilityLabel="Contraseña inicial"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={(value) => {
                setPassword(value);
                setError(null);
              }}
              placeholder="Mínimo 8 caracteres"
              placeholderTextColor={colors.muted}
              secureTextEntry={!showPassword}
              style={styles.passwordInput}
              value={password}
            />
            <Pressable
              accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setShowPassword((current) => !current)}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={colors.muted}
              />
            </Pressable>
          </View>
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>
            {error}
          </Text>
        ) : null}
      </AdminPage>
    </AdminGuard>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  passwordGroup: { gap: 5 },
  label: { color: colors.text, fontSize: 15, fontWeight: "800" },
  required: { color: colors.danger },
  passwordBox: {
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
  passwordInput: { flex: 1, paddingVertical: 10, color: colors.text, fontSize: 15 },
});
