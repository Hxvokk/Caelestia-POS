import { useEffect, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { z } from "zod";
import { getApiErrorMessage } from "../../../shared/api/client";
import {
  createLaptopUnit,
  deleteLaptopUnit,
  updateLaptopUnit,
} from "../../../shared/api/inventoryAdminApi";
import { getLaptopModels, getLaptopUnit } from "../../../shared/api/inventoryApi";
import type { LaptopModel, LaptopUnit } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminConfirmModal,
  AdminDangerButton,
  AdminField,
  AdminGuard,
  AdminHelperText,
  AdminListRow,
  AdminHero,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminSelect,
} from "../components/AdminAccess";
import { formatModelSpecs } from "../utils/modelSpecs";

const unitFormSchema = z.object({
  modelId: z.string().min(1, "Selecciona un modelo."),
  serialNumber: z.string().trim().min(1, "Escribe el número de serie.").max(100),
});

export function LaptopUnitFormScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const unitId = id ? Number(id) : null;
  const isEditing = unitId !== null;
  const [models, setModels] = useState<LaptopModel[]>([]);
  const [unit, setUnit] = useState<LaptopUnit | null>(null);
  const [modelId, setModelId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(unitId));
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);

  useEffect(() => {
    let active = true;
    const unitRequest = unitId ? getLaptopUnit(unitId) : Promise.resolve(null);
    Promise.all([getLaptopModels(), unitRequest])
      .then(([nextModels, nextUnit]) => {
        if (!active) return;
        setModels(nextModels);
        if (nextUnit) {
          setUnit(nextUnit);
          setModelId(String(nextUnit.modelId));
          setSerialNumber(nextUnit.serialNumber);
        }
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unitId]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/admin/units"));

  const save = async () => {
    const parsed = unitFormSchema.safeParse({ modelId, serialNumber });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos del formulario.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const request = {
        modelId: Number(parsed.data.modelId),
        serialNumber: parsed.data.serialNumber,
      };
      if (unitId) await updateLaptopUnit(unitId, request);
      else await createLaptopUnit(request);
      router.dismissTo("/admin/units");
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (unitId === null) return;
    setIsDeleting(true);
    try {
      await deleteLaptopUnit(unitId);
      setConfirmDelete(false);
      router.dismissTo("/admin/units");
    } catch (deleteError) {
      setConfirmDelete(false);
      setError(getApiErrorMessage(deleteError));
    } finally {
      setIsDeleting(false);
    }
  };

  const currentModel = models.find((model) => model.id === unit?.modelId);

  return (
    <AdminGuard>
      <AdminPage
        footer={
          <>
            <AdminPrimaryButton
              disabled={isSaving || isLoading || models.length === 0}
              icon="checkmark"
              label={isSaving ? "Guardando…" : "Guardar"}
              onPress={() => (isEditing ? setConfirmSave(true) : void save())}
            />
            <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
          </>
        }
        title={isEditing ? "Editar unidad" : "Nueva unidad"}
      >
        <AdminHero
          description={
            isEditing
              ? "Actualiza los datos de la unidad."
              : "Agrega una nueva unidad al inventario."
          }
          icon="cube-outline"
          sparkle
          title={isEditing ? "Editar unidad" : "Registrar unidad"}
        />
        {isEditing ? (
          <>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: "800" }}>Modelo</Text>
            <AdminListRow
              eyebrow={unit?.brandName}
              icon="laptop-outline"
              imageUrl={currentModel?.imageUrl}
              largeImage
              specs={
                currentModel
                  ? [
                      { icon: "hardware-chip-outline", text: currentModel.processorOrChip },
                      {
                        icon: "albums-outline",
                        text:
                          currentModel.ramGb !== null
                            ? `RAM: ${currentModel.ramGb} GB`
                            : currentModel.unifiedMemoryGb !== null
                              ? `Memoria: ${currentModel.unifiedMemoryGb} GB`
                              : "Memoria no especificada",
                      },
                      { icon: "server-outline", text: `${currentModel.storageGb} GB ${currentModel.storageType}` },
                    ]
                  : undefined
              }
              title={unit?.modelName ?? "Cargando…"}
            />
            <AdminHelperText>
              El modelo de una unidad no se puede cambiar. Si te equivocaste de modelo, elimina la unidad y
              regístrala de nuevo.
            </AdminHelperText>
          </>
        ) : (
          <AdminSelect
            emptyMessage="Registra un modelo antes de crear una unidad física."
            label="Modelo"
            onChange={(value) => {
              setModelId(value);
              setError(null);
            }}
            options={models.map((model) => ({
              value: String(model.id),
              label: `${model.brandName} · ${model.name} · ${formatModelSpecs(model)}`,
            }))}
            placeholder={isLoading ? "Cargando modelos…" : "Selecciona un modelo"}
            required
            value={modelId}
          />
        )}
        <AdminField
          label="Número de serie"
          onChangeText={(value) => {
            setSerialNumber(value);
            setError(null);
          }}
          placeholder="Número indicado en el equipo"
          required
          value={serialNumber}
        />
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>
            {error}
          </Text>
        ) : null}
        {unit?.status === "vendida" ? (
          <AdminHelperText>
            Esta unidad ya está vendida; la API rechazará cualquier modificación.
          </AdminHelperText>
        ) : null}
        {isEditing ? (
          <AdminDangerButton
            disabled={!unit}
            label="Eliminar unidad"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </AdminPage>
      <AdminConfirmModal
        busy={isSaving}
        busyLabel="Guardando…"
        confirmLabel="Guardar"
        icon="checkmark"
        message={`Se actualizarán los datos de la unidad "{unit?.serialNumber ?? serialNumber}".`}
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
        message={`Se eliminará la unidad "${unit?.serialNumber ?? ""}". Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="¿Eliminar unidad?"
        visible={confirmDelete}
      />
    </AdminGuard>
  );
}
