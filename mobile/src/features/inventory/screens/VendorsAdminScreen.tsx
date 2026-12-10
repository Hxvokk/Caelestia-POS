import { useCallback, useState } from "react";
import { Switch, Text } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { getApiErrorMessage } from "../../../shared/api/client";
import { getVendors, setVendorActive } from "../../../shared/api/usersApi";
import type { VendorAccount } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminChip,
  AdminConfirmModal,
  AdminGuard,
  AdminListHeader,
  AdminListRow,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminState,
} from "../components/AdminAccess";

export function VendorsAdminScreen() {
  const colors = useColors();
  const { created } = useLocalSearchParams<{ created?: string }>();
  const [vendors, setVendors] = useState<VendorAccount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [pending, setPending] = useState<VendorAccount | null>(null);
  const [isChanging, setIsChanging] = useState(false);

  const loadVendors = useCallback(async () => {
    setIsLoading(true);
    try {
      setVendors(await getVendors());
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadVendors();
    }, [loadVendors]),
  );

  const confirmChange = async () => {
    if (!pending) return;
    setIsChanging(true);
    setError(null);
    try {
      await setVendorActive(pending.id, !pending.isActive);
      setPending(null);
      await loadVendors();
    } catch (statusError) {
      setPending(null);
      setError(getApiErrorMessage(statusError));
    } finally {
      setIsChanging(false);
    }
  };

  const openNew = () => router.push("/admin/users/new");
  const nextIsActive = pending ? !pending.isActive : false;

  const renderBody = () => {
    if (isLoading && !hasLoaded) {
      return (
        <AdminLoading description="Espera un momento mientras obtenemos la información." title="Cargando vendedores…" />
      );
    }
    if (error && vendors.length === 0) {
      return (
        <AdminState
          badge="alert"
          description={`${error} Por favor, inténtalo de nuevo.`}
          title="Ocurrió un error"
          tone="error"
        >
          <AdminPrimaryButton icon="refresh" label="Reintentar" onPress={() => void loadVendors()} />
        </AdminState>
      );
    }
    if (vendors.length === 0) {
      return (
        <AdminState
          badge="search"
          description="Aún no hay cuentas de vendedor. Puedes crear una nueva para comenzar."
          title="No hay vendedores"
        >
          <AdminPrimaryButton icon="add" label="Nuevo vendedor" onPress={openNew} />
        </AdminState>
      );
    }
    return (
      <>
        <AdminListHeader actionLabel="Nuevo vendedor" onAction={openNew} title={`Vendedores (${vendors.length})`} />
        {created === "1" ? (
          <Text accessibilityLiveRegion="polite" style={{ color: colors.success, fontSize: 13, lineHeight: 19 }}>
            Cuenta creada. Comparte la contraseña inicial por un canal seguro.
          </Text>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        {vendors.map((vendor) => (
          <AdminListRow
            key={vendor.id}
            badge={
              <AdminChip
                label={vendor.isActive ? "Activo" : "Inactivo"}
                tone={vendor.isActive ? "success" : "muted"}
              />
            }
            icon="person-outline"
            monogram={vendor.name}
            right={
              <Switch
                accessibilityLabel={`${vendor.isActive ? "Desactivar" : "Activar"} acceso de ${vendor.name}`}
                onValueChange={() => setPending(vendor)}
                thumbColor="#FFFFFF"
                trackColor={{ false: colors.skeletonStrong, true: colors.primary }}
                value={vendor.isActive}
              />
            }
            subtitle={vendor.email}
            title={vendor.name}
          />
        ))}
      </>
    );
  };

  const showList = hasLoaded && vendors.length > 0;

  return (
    <AdminGuard>
      <AdminPage scroll={showList} title="Vendedores">
        {renderBody()}
      </AdminPage>
      <AdminConfirmModal
        busy={isChanging}
        busyLabel="Guardando…"
        confirmLabel={nextIsActive ? "Activar" : "Desactivar"}
        icon={nextIsActive ? "checkmark-circle-outline" : "ban-outline"}
        message={
          nextIsActive
            ? `¿Permitir nuevamente el acceso de ${pending?.name ?? ""}?`
            : `¿Bloquear el acceso de ${pending?.name ?? ""}? Sus ventas históricas se conservarán.`
        }
        onCancel={() => setPending(null)}
        onConfirm={() => void confirmChange()}
        title={nextIsActive ? "¿Activar vendedor?" : "¿Desactivar vendedor?"}
        tone={nextIsActive ? "primary" : "danger"}
        visible={pending !== null}
      />
    </AdminGuard>
  );
}
