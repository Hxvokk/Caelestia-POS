import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { z } from "zod";
import { getApiErrorMessage } from "../../../shared/api/client";
import {
  createLaptopModel,
  deleteLaptopModel,
  uploadLaptopModelImage,
  updateLaptopModel,
  type SaveLaptopModelRequest,
} from "../../../shared/api/inventoryAdminApi";
import { getBrands, getLaptopModel } from "../../../shared/api/inventoryApi";
import type { Brand, LaptopModel } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminCard,
  AdminConfirmModal,
  AdminDangerButton,
  AdminField,
  AdminGuard,
  AdminHelperText,
  AdminPage,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminSelect,
} from "../components/AdminAccess";

const positiveInteger = (value: string) =>
  !value.trim() ||
  (/^\d+$/.test(value.trim()) &&
    Number(value) > 0 &&
    Number(value) <= 2_147_483_647);
const positiveDecimal = (value: string) =>
  /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
  Number(value) > 0 &&
  Number(value) <= 9_999_999_999.99;
const positiveVram = (value: string) =>
  !value.trim() ||
  (/^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number(value) > 0 &&
    Number(value) <= 9_999.99);
const isLevel = (value: string) => ["básico", "medio", "alto"].includes(value);
const levelOptions = ["básico", "medio", "alto"];

const modelFormSchema = z.object({
  brandId: z.string().min(1, "Selecciona una marca."),
  sku: z.string().max(120, "El SKU no puede superar 120 caracteres."),
  name: z.string().trim().min(1, "Escribe el nombre del modelo.").max(120),
  processorOrChip: z.string().trim().min(1, "Escribe el procesador o chip.").max(150),
  cpuCores: z.string().refine(positiveInteger, "Usa un entero positivo o deja el campo vacío."),
  cpuThreads: z.string().refine(positiveInteger, "Usa un entero positivo o deja el campo vacío."),
  unifiedMemoryGb: z.string().refine(positiveInteger, "Usa un entero positivo o deja el campo vacío."),
  ramGb: z.string().refine(positiveInteger, "Usa un entero positivo o deja el campo vacío."),
  storageGb: z.string().refine(positiveInteger, "El almacenamiento debe ser un entero positivo."),
  storageType: z.string().trim().min(1, "Escribe el tipo de almacenamiento.").max(20),
  gpu: z.string().max(150),
  gpuType: z.enum(["", "integrada", "dedicada", "híbrida"]),
  gpuVramGb: z.string().refine(positiveVram, "Usa un valor positivo con hasta dos decimales o deja vacío."),
  cpuLevel: z.string().refine(isLevel, "Selecciona el nivel de CPU."),
  gpuLevel: z.string().refine(isLevel, "Selecciona el nivel de GPU."),
  price: z.string().refine(positiveDecimal, "El precio debe ser positivo y tener hasta dos decimales."),
});

type ModelFormValues = z.infer<typeof modelFormSchema>;

const emptyValues: ModelFormValues = {
  brandId: "",
  sku: "",
  name: "",
  processorOrChip: "",
  cpuCores: "",
  cpuThreads: "",
  unifiedMemoryGb: "",
  ramGb: "",
  storageGb: "",
  storageType: "SSD",
  gpu: "",
  gpuType: "",
  gpuVramGb: "",
  cpuLevel: "",
  gpuLevel: "",
  price: "",
};

// Fields the schema allows to be empty but the form requires: the processor and memory data and the GPU.
function missingSpecErrors(values: ModelFormValues, isApple: boolean): Record<string, string> {
  const result: Record<string, string> = {};
  if (!values.cpuCores.trim()) result.cpuCores = "Indica los núcleos de CPU.";
  if (!values.cpuThreads.trim()) result.cpuThreads = "Indica los hilos de CPU.";
  if (isApple) {
    if (!values.unifiedMemoryGb.trim()) result.unifiedMemoryGb = "Indica la memoria unificada.";
  } else if (!values.ramGb.trim()) {
    result.ramGb = "Indica la RAM.";
  }
  if (!values.gpu.trim()) result.gpu = "Indica la GPU.";
  if (requiresVram(values) && !values.gpuVramGb.trim()) result.gpuVramGb = "Indica la VRAM de la GPU.";
  return result;
}

// An integrated GPU shares system memory, so only dedicated and hybrid GPUs need their own VRAM.
function requiresVram(values: ModelFormValues): boolean {
  return values.gpuType === "dedicada" || values.gpuType === "híbrida";
}

function optionalNumber(value: string): number | null {
  return value.trim() ? Number(value) : null;
}

function modelToFormValues(model: LaptopModel): ModelFormValues {
  return {
    brandId: String(model.brandId),
    sku: model.sku ?? "",
    name: model.name,
    processorOrChip: model.processorOrChip,
    cpuCores: model.cpuCores === null ? "" : String(model.cpuCores),
    cpuThreads: model.cpuThreads === null ? "" : String(model.cpuThreads),
    unifiedMemoryGb: model.unifiedMemoryGb === null ? "" : String(model.unifiedMemoryGb),
    ramGb: model.ramGb === null ? "" : String(model.ramGb),
    storageGb: String(model.storageGb),
    storageType: model.storageType,
    gpu: model.gpu ?? "",
    gpuType: model.gpuType === null ? "" : model.gpuType as ModelFormValues["gpuType"],
    gpuVramGb: model.gpuVramGb === null ? "" : String(model.gpuVramGb),
    cpuLevel: model.cpuLevel ?? "",
    gpuLevel: model.gpuLevel ?? "",
    price: String(model.price),
  };
}

export function LaptopModelFormScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const modelId = id ? Number(id) : null;
  const [brands, setBrands] = useState<Brand[]>([]);
  const [model, setModel] = useState<LaptopModel | null>(null);
  const [persistedModelId, setPersistedModelId] = useState<number | null>(null);
  const [selectedImage, setSelectedImage] = useState<{
    uri: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    fileSize?: number;
  } | null>(null);
  const [values, setValues] = useState<ModelFormValues>(emptyValues);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(modelId));
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const effectiveModelId = modelId ?? persistedModelId;
  const selectedBrand = brands.find((brand) => String(brand.id) === values.brandId);
  const isApple = /apple/i.test(selectedBrand?.name ?? "");
  const isEditing = effectiveModelId !== null;

  const pickModelImage = async () => {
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
        setValidationMessage("Elige una imagen JPEG, PNG o WebP.");
        return;
      }
      if (asset.fileSize !== undefined && asset.fileSize > 5 * 1024 * 1024) {
        setValidationMessage("La imagen no puede superar 5 MB.");
        return;
      }

      setSelectedImage({ uri: asset.uri, mimeType, fileSize: asset.fileSize });
      setValidationMessage(null);
    } catch (pickerError) {
      setValidationMessage(getApiErrorMessage(pickerError));
    }
  };

  useEffect(() => {
    let active = true;
    const requests: [Promise<Brand[]>, Promise<LaptopModel | null>] = [
      getBrands(),
      modelId ? getLaptopModel(modelId) : Promise.resolve(null),
    ];
    Promise.all(requests)
      .then(([nextBrands, nextModel]) => {
        if (!active) return;
        setBrands(nextBrands);
        if (nextModel) {
          setModel(nextModel);
          setValues(modelToFormValues(nextModel));
        }
        setValidationMessage(null);
      })
      .catch((loadError: unknown) => {
        if (active) setValidationMessage(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [modelId]);

  const errors = useMemo(() => {
    const result = modelFormSchema.safeParse(values);
    const schemaErrors = result.success ? {} : Object.fromEntries(
      result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
    ) as Record<string, string>;
    return { ...missingSpecErrors(values, isApple), ...schemaErrors };
  }, [values, isApple]);

  const setField = <K extends keyof ModelFormValues>(key: K, value: ModelFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    const result = modelFormSchema.safeParse(values);
    if (!result.success) {
      setValidationMessage(result.error.issues[0]?.message ?? "Revisa los datos del formulario.");
      return;
    }
    const missing = Object.values(missingSpecErrors(values, isApple));
    if (missing.length > 0) {
      setValidationMessage(missing[0]);
      return;
    }

    const form = result.data;
    const request: SaveLaptopModelRequest = {
      brandId: Number(form.brandId),
      sku: form.sku.trim() || null,
      name: form.name,
      processorOrChip: form.processorOrChip,
      cpuCores: optionalNumber(form.cpuCores),
      cpuThreads: optionalNumber(form.cpuThreads),
      unifiedMemoryGb: isApple ? optionalNumber(form.unifiedMemoryGb) : null,
      ramGb: optionalNumber(form.ramGb),
      storageGb: Number(form.storageGb),
      storageType: form.storageType,
      gpu: form.gpu.trim() || null,
      gpuType: form.gpuType || null,
      gpuVramGb: optionalNumber(form.gpuVramGb),
      cpuLevel: form.cpuLevel,
      gpuLevel: form.gpuLevel,
      price: Number(form.price),
      priceSourceUrl: model?.priceSourceUrl ?? null,
      priceCheckedOn: model?.priceCheckedOn ?? null,
      specificationsSource: model?.specificationsSource ?? null,
      imageUrl: model?.imageUrl ?? null,
      imageSourceUrl: model?.imageSourceUrl ?? null,
      imageTermsUrl: model?.imageTermsUrl ?? null,
      imageRightsStatus: model?.imageRightsStatus ?? "no_confirmado",
    };

    setIsSaving(true);
    setValidationMessage(null);
    try {
      let savedModelId = effectiveModelId;
      if (savedModelId !== null) {
        await updateLaptopModel(savedModelId, request);
      } else {
        const createdModel = await createLaptopModel(request);
        savedModelId = createdModel.id;
        setPersistedModelId(createdModel.id);
        setModel(createdModel);
      }

      if (selectedImage) {
        const imageResponse = await uploadLaptopModelImage(savedModelId, selectedImage);
        setModel((current) => current
          ? {
              ...current,
              imageUrl: imageResponse.imageUrl,
              imageRightsStatus: imageResponse.imageRightsStatus,
            }
          : current);
        setSelectedImage(null);
      }
      router.dismissTo("/admin/models");
    } catch (saveError) {
      setValidationMessage(getApiErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/admin/models"));

  const remove = async () => {
    if (effectiveModelId === null) return;
    setIsDeleting(true);
    try {
      await deleteLaptopModel(effectiveModelId);
      setConfirmDelete(false);
      router.dismissTo("/admin/models");
    } catch (deleteError) {
      setConfirmDelete(false);
      setValidationMessage(getApiErrorMessage(deleteError));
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
              disabled={isSaving || isLoading || brands.length === 0}
              icon="checkmark"
              label={isSaving ? "Guardando…" : "Guardar"}
              onPress={() => (isEditing ? setConfirmSave(true) : void save())}
            />
            <AdminSecondaryButton icon="arrow-back" label="Cancelar" onPress={goBack} />
          </>
        }
        title={isEditing ? "Editar modelo" : "Nuevo modelo"}
      >
        {isLoading ? <AdminHelperText>Cargando información…</AdminHelperText> : null}
        {validationMessage ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {validationMessage}
          </Text>
        ) : null}

        <AdminCard>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>Imagen del modelo</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 110,
                height: 90,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                backgroundColor: colors.surface,
              }}
            >
              {selectedImage || model?.imageUrl ? (
                <Image
                  resizeMode="contain"
                  source={{ uri: selectedImage?.uri ?? model?.imageUrl ?? "" }}
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
                  Sin imagen
                </Text>
              )}
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <AdminSecondaryButton
                icon="image-outline"
                label={selectedImage || model?.imageUrl ? "Cambiar imagen" : "Seleccionar imagen"}
                onPress={() => void pickModelImage()}
              />
              <AdminHelperText>JPG, PNG o WebP (máx. 5 MB).</AdminHelperText>
            </View>
          </View>
        </AdminCard>

        <AdminSelect
          emptyMessage="Registra una marca antes de crear un modelo."
          label="Marca"
          onChange={(value) => setField("brandId", value)}
          options={brands.map((brand) => ({ value: String(brand.id), label: brand.name }))}
          placeholder="Selecciona una marca"
          required
          value={values.brandId}
        />
        {errors.brandId ? <Text style={{ color: colors.danger }}>{errors.brandId}</Text> : null}

        <AdminField required label="Nombre del modelo" value={values.name} onChangeText={(value) => setField("name", value)} />
        {errors.name ? <Text style={{ color: colors.danger }}>{errors.name}</Text> : null}
        <AdminField label="SKU" value={values.sku} onChangeText={(value) => setField("sku", value)} />
        <AdminField required label="Procesador o chip" value={values.processorOrChip} onChangeText={(value) => setField("processorOrChip", value)} />
        {errors.processorOrChip ? <Text style={{ color: colors.danger }}>{errors.processorOrChip}</Text> : null}

        <AdminCard>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>Procesador y memoria</Text>
          <AdminField required label="Núcleos de CPU" keyboardType="number-pad" value={values.cpuCores} onChangeText={(value) => setField("cpuCores", value)} />
          {errors.cpuCores ? <Text style={{ color: colors.danger }}>{errors.cpuCores}</Text> : null}
          <AdminField required label="Hilos de CPU" keyboardType="number-pad" value={values.cpuThreads} onChangeText={(value) => setField("cpuThreads", value)} />
          {errors.cpuThreads ? <Text style={{ color: colors.danger }}>{errors.cpuThreads}</Text> : null}
          <AdminField label="RAM en GB" required={!isApple} keyboardType="number-pad" value={values.ramGb} onChangeText={(value) => setField("ramGb", value)} />
          {errors.ramGb ? <Text style={{ color: colors.danger }}>{errors.ramGb}</Text> : null}
          {isApple ? (
            <>
              <AdminField required label="Memoria unificada en GB" keyboardType="number-pad" value={values.unifiedMemoryGb} onChangeText={(value) => setField("unifiedMemoryGb", value)} />
              {errors.unifiedMemoryGb ? <Text style={{ color: colors.danger }}>{errors.unifiedMemoryGb}</Text> : null}
            </>
          ) : null}
        </AdminCard>

        <AdminCard>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>Almacenamiento y gráficos</Text>
          <AdminField required label="Almacenamiento en GB" keyboardType="number-pad" value={values.storageGb} onChangeText={(value) => setField("storageGb", value)} />
          {errors.storageGb ? <Text style={{ color: colors.danger }}>{errors.storageGb}</Text> : null}
          <AdminField required label="Tipo de almacenamiento" placeholder="SSD" value={values.storageType} onChangeText={(value) => setField("storageType", value)} />
          {errors.storageType ? <Text style={{ color: colors.danger }}>{errors.storageType}</Text> : null}
          <AdminField required label="GPU" value={values.gpu} onChangeText={(value) => setField("gpu", value)} />
          {errors.gpu ? <Text style={{ color: colors.danger }}>{errors.gpu}</Text> : null}
          <Text style={{ color: colors.muted, fontSize: 12 }}>Tipo de GPU</Text>
          <OptionRow
            values={["", "integrada", "dedicada", "híbrida"]}
            selected={values.gpuType}
            onSelect={(value) => setField("gpuType", value as ModelFormValues["gpuType"])}
          />
          <AdminField label="VRAM dedicada en GB" required={requiresVram(values)} keyboardType="decimal-pad" value={values.gpuVramGb} onChangeText={(value) => setField("gpuVramGb", value)} />
          {errors.gpuVramGb ? <Text style={{ color: colors.danger }}>{errors.gpuVramGb}</Text> : null}
        </AdminCard>

        <AdminCard>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>Precio</Text>
          <AdminField required label="Precio en MXN" keyboardType="decimal-pad" value={values.price} onChangeText={(value) => setField("price", value)} />
          {errors.price ? <Text style={{ color: colors.danger }}>{errors.price}</Text> : null}
        </AdminCard>

        <AdminCard>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>Niveles de referencia</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Nivel de CPU <Text style={{ color: colors.danger }}>*</Text>
          </Text>
          <OptionRow values={levelOptions} selected={values.cpuLevel} onSelect={(value) => setField("cpuLevel", value)} />
          {errors.cpuLevel ? <Text style={{ color: colors.danger }}>{errors.cpuLevel}</Text> : null}
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Nivel de GPU <Text style={{ color: colors.danger }}>*</Text>
          </Text>
          <OptionRow values={levelOptions} selected={values.gpuLevel} onSelect={(value) => setField("gpuLevel", value)} />
          {errors.gpuLevel ? <Text style={{ color: colors.danger }}>{errors.gpuLevel}</Text> : null}
        </AdminCard>

        {isEditing ? (
          <AdminDangerButton
            disabled={isLoading}
            label="Eliminar modelo"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </AdminPage>
      <AdminConfirmModal
        busy={isSaving}
        busyLabel="Guardando…"
        confirmLabel="Guardar"
        icon="checkmark"
        message={`Se actualizarán los datos del modelo "{model?.name ?? values.name}".`}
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
        message={`Se eliminará el modelo "${model?.name ?? ""}". Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title="¿Eliminar modelo?"
        visible={confirmDelete}
      />
    </AdminGuard>
  );
}

function OptionRow({
  values,
  selected,
  onSelect,
}: {
  values: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {values.map((value) => {
        const isSelected = value === selected;
        return (
          <Pressable
            key={value || "none"}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(value)}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 8,
              borderWidth: 1,
              borderColor: isSelected ? colors.primary : colors.border,
              borderRadius: 20,
              backgroundColor: isSelected ? colors.blueBackground : colors.surface,
            }}
          >
            <Text style={{ color: isSelected ? colors.primary : colors.text, fontWeight: isSelected ? "700" : "400" }}>
              {value || "Sin esp."}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
