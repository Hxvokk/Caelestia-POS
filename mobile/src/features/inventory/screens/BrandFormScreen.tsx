import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { createBrand, deleteBrand, updateBrand } from "../../../shared/api/inventoryAdminApi";
import { getBrands } from "../../../shared/api/inventoryApi";
import { getApiErrorMessage } from "../../../shared/api/client";
import type { Brand } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import { Text } from "react-native";
import {
  AdminConfirmModal,
  AdminDangerButton,
  AdminField,
  AdminGuard,
  AdminHero,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
} from "../components/AdminAccess";

const NAME_LIMIT = 80;

export function BrandFormScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const brandId = id ? Number(id) : null;
  const isEditing = brandId !== null;
  const [brand, setBrand] = useState<Brand | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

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
      });
    return () => {
      active = false;
    };
  }, [brandId]);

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
      if (brandId !== null) {
        await updateBrand(brandId, { name: normalizedName });
      } else {
        await createBrand({ name: normalizedName });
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

  return (
    <AdminGuard>
      <AdminPage
        footer={
          <>
            <AdminPrimaryButton
              disabled={isSaving || (isEditing && !brand)}
              icon="checkmark"
              label={isSaving ? "Guardando…" : "Guardar"}
              onPress={() => void save()}
            />
            <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
          </>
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
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>
            {error}
          </Text>
        ) : null}
        {isEditing ? (
          <>
            <AdminDangerButton
              disabled={!brand}
              label="Eliminar marca"
              onPress={() => setConfirmDelete(true)}
            />
          </>
        ) : null}
      </AdminPage>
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
