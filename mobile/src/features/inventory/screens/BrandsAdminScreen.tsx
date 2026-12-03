import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { getBrands } from "../../../shared/api/inventoryApi";
import { getApiErrorMessage } from "../../../shared/api/client";
import type { Brand } from "../../../shared/api/types";
import { useColors } from "../../../shared/config/ThemeProvider";
import {
  AdminGuard,
  AdminListHeader,
  AdminListRow,
  AdminLoading,
  AdminPage,
  AdminPrimaryButton,
  AdminState,
} from "../components/AdminAccess";

export function BrandsAdminScreen() {
  const colors = useColors();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadBrands = useCallback(async () => {
    setIsLoading(true);
    try {
      setBrands(await getBrands());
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
      void loadBrands();
    }, [loadBrands]),
  );

  const openNew = () => router.push("/admin/brands/new");

  const renderBody = () => {
    if (isLoading && !hasLoaded) {
      return (
        <AdminLoading description="Espera un momento mientras obtenemos la información." title="Cargando marcas…" />
      );
    }
    if (error && brands.length === 0) {
      return (
        <AdminState
          badge="alert"
          description={`${error} Por favor, inténtalo de nuevo.`}
          title="Ocurrió un error"
          tone="error"
        >
          <AdminPrimaryButton icon="refresh" label="Reintentar" onPress={() => void loadBrands()} />
        </AdminState>
      );
    }
    if (brands.length === 0) {
      return (
        <AdminState
          badge="search"
          description="Aún no hay marcas registradas. Puedes crear una nueva para comenzar."
          title="No hay marcas"
        >
          <AdminPrimaryButton icon="add" label="Nueva marca" onPress={openNew} />
        </AdminState>
      );
    }
    return (
      <>
        <AdminListHeader actionLabel="Nueva marca" onAction={openNew} title={`Marcas (${brands.length})`} />
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
        {brands.map((brand) => (
          <AdminListRow
            key={brand.id}
            icon="pricetag-outline"
            imageUrl={brand.logoUrl}
            monogram={brand.name}
            onPress={() =>
              router.push({ pathname: "/admin/brands/[id]", params: { id: String(brand.id) } })
            }
            title={brand.name}
          />
        ))}
      </>
    );
  };

  const showList = hasLoaded && brands.length > 0;

  return (
    <AdminGuard>
      <AdminPage scroll={showList} title="Marcas">
        {renderBody()}
      </AdminPage>
    </AdminGuard>
  );
}
