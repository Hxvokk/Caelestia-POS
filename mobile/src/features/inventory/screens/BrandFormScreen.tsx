import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  createBrand,
  deleteBrand,
  updateBrand,
  uploadBrandLogo,
  type BrandLogoUploadRequest,
} from "../../../shared/api/inventoryAdminApi";
import { getBrands } from "../../../shared/api/inventoryApi";
import { getApiErrorMessage } from "../../../shared/api/client";
import type { Brand } from "../../../shared/api/types";
import { useColors, useThemedStyles, type ColorTokens } from "../../../shared/config/ThemeProvider";
import { Image, StyleSheet, Text, View } from "react-native";
import {
  AdminCard,
  AdminConfirmModal,
  AdminDangerButton,
  AdminField,
  AdminGuard,
  AdminHelperText,
  AdminHero,
  AdminLoading,
  AdminMonogram,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
} from "../components/AdminAccess";

const NAME_LIMIT = 80;
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export function BrandFormScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const brandId = id ? Number(id) : null;
  const isEditing = brandId !== null;
  const [persistedBrandId, setPersistedBrandId] = useState<number | null>(null);
  const [selectedLogo, setSelectedLogo] = useState<BrandLogoUploadRequest | null>(null);
  const [brand, setBrand] = useState<Brand | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [isLoadingBrand, setIsLoadingBrand] = useState(brandId !== null);

  useEffect(() => {
    if (brandId === null) return;
    let active = true;
    getBrands()
      .then((brands) => {
        if (!active) return;
        const found = brands.find((candidate) => candidate.id === brandId) ?? null;
        setBrand(found);
        setName(found?.name ?? "");
        if (!found) setError("No se encontró la marca.");
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setIsLoadingBrand(false);
      });
    return () => {
      active = false;
    };
  }, [brandId]);

  const pickLogo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.85,
        exif: false,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      const mimeType = asset.mimeType;
      if (mimeType !== "image/jpeg" && mimeType !== "image/png" && mimeType !== "image/webp") {
        setError("Elige una imagen JPEG, PNG o WebP.");
        return;
      }
      if (asset.fileSize !== undefined && asset.fileSize > LOGO_MAX_BYTES) {
        setError("El logo no puede superar 5 MB.");
        return;
      }

      setSelectedLogo({ uri: asset.uri, mimeType });
      setError(null);
    } catch (pickerError) {
      setError(getApiErrorMessage(pickerError));
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/admin/brands"));

  const save = async () => {
    const normalizedName = name.trim();
    if (!normalizedName) {
      setError("Escribe el nombre de la marca.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      let savedBrandId = brandId ?? persistedBrandId;
      if (savedBrandId !== null) {
        await updateBrand(savedBrandId, { name: normalizedName });
      } else {
        const created = await createBrand({ name: normalizedName });
        savedBrandId = created.id;
        setPersistedBrandId(created.id);
      }

      if (selectedLogo) {
        const { logoUrl } = await uploadBrandLogo(savedBrandId, selectedLogo);
        setBrand((current) => (current ? { ...current, logoUrl } : current));
        setSelectedLogo(null);
      }
      router.dismissTo("/admin/brands");
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (brandId === null) return;
    setIsDeleting(true);
    try {
      await deleteBrand(brandId);
      setConfirmDelete(false);
      router.dismissTo("/admin/brands");
    } catch (deleteError) {
      setConfirmDelete(false);
      setError(getApiErrorMessage(deleteError));
    } finally {
      setIsDeleting(false);
    }
  };

  const logoUri = selectedLogo?.uri ?? brand?.logoUrl ?? null;

  // Wait for the saved brand before drawing the form, so the name and logo do not appear to regenerate.
  if (isLoadingBrand) {
    return (
      <AdminGuard>
        <AdminPage scroll={false} title="Editar marca">
          <AdminLoading title="Cargando marca…" />
        </AdminPage>
      </AdminGuard>
    );
  }

  return (
    <AdminGuard>
      <AdminPage
        footer={
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
            </View>
            <View style={{ flex: 1 }}>
              <AdminPrimaryButton
                disabled={isSaving || (isEditing && !brand)}
                icon="checkmark"
                label={isSaving ? "Guardando…" : "Guardar"}
                onPress={() => (isEditing ? setConfirmSave(true) : void save())}
              />
            </View>
          </View>
        }
        title={isEditing ? "Editar marca" : "Nueva marca"}
      >
        <AdminHero
          description={
            isEditing
              ? "Actualiza el nombre de la marca."
              : "Registra una nueva marca en el sistema."
          }
          icon="pricetag-outline"
          imageUrl={logoUri}
          monogram={name}
          title={isEditing ? "Editar marca" : "Crear marca"}
        />
        <AdminField
          label="Nombre de la marca"
          maxLength={NAME_LIMIT}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder="Nombre de la marca"
          required
          value={name}
        />
        <AdminCard>
          <Text style={styles.logoTitle}>Logo de la marca</Text>
          <View style={styles.logoRow}>
            <View style={styles.logoBox}>
              {logoUri ? (
                <Image resizeMode="contain" source={{ uri: logoUri }} style={styles.logoImage} />
              ) : (
                <AdminMonogram name={name} size={64} />
              )}
            </View>
            <View style={styles.logoActions}>
              <AdminSecondaryButton
                icon="image-outline"
                label={logoUri ? "Cambiar logo" : "Seleccionar logo"}
                onPress={() => void pickLogo()}
              />
              <AdminHelperText>JPG, PNG o WebP (máx. 5 MB).</AdminHelperText>
            </View>
          </View>
        </AdminCard>
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>
            {error}
          </Text>
        ) : null}
        {isEditing ? (
          <AdminDangerButton
            disabled={!brand}
            label="Eliminar marca"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </AdminPage>
      <AdminConfirmModal
        busy={isSaving}
        busyLabel="Guardando…"
        confirmLabel="Guardar"
        icon="checkmark"
        message={`Se actualizarán los datos de la marca "{brand?.name ?? name}".`}
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => {
          setConfirmSave(false);
          void save();
        }}
        title="¿Guardar los cambios?"
        tone="primary"
        visible={confirmSave}
      />
      <AdminConfirmModal
        busy={isDeleting}
        message={`Se eliminará la marca "${brand?.name ?? ""}". Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="¿Eliminar marca?"
        visible={confirmDelete}
      />
    </AdminGuard>
  );
}

const createStyles = (colors: ColorTokens) => StyleSheet.create({
  logoTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoBox: {
    width: 110,
    height: 90,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  logoImage: { width: "100%", height: "100%" },
  logoActions: { flex: 1, gap: 6 },
});
