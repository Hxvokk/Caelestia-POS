import { router } from "expo-router";
import {
  AdminGuard,
  AdminHero,
  AdminListRow,
  AdminPage,
} from "../components/AdminAccess";

export function InventoryAdminScreen() {
  return (
    <AdminGuard>
      <AdminPage title="Administración">
        <AdminHero
          description="Gestiona las marcas, modelos, unidades y vendedores del sistema."
          icon="settings-outline"
          title="Administración"
        />
        <AdminListRow
          icon="pricetag-outline"
          onPress={() => router.push("/admin/brands")}
          subtitle="Gestiona las marcas de laptops."
          title="Marcas"
        />
        <AdminListRow
          icon="laptop-outline"
          onPress={() => router.push("/admin/models")}
          subtitle="Gestiona los modelos de laptops."
          title="Modelos"
        />
        <AdminListRow
          icon="cube-outline"
          onPress={() => router.push("/admin/units")}
          subtitle="Gestiona las unidades (inventario)."
          title="Unidades"
        />
        <AdminListRow
          icon="people-outline"
          onPress={() => router.push("/admin/users")}
          subtitle="Gestiona las cuentas de vendedores."
          title="Vendedores"
        />
      </AdminPage>
    </AdminGuard>
  );
}
