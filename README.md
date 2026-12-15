# Caelestia POS

Aplicación móvil de punto de venta para una tienda de laptops. Permite administrar el catálogo y el inventario físico, registrar ventas con pagos simulados y recibir recomendaciones de un asesor inteligente que solo propone modelos con existencias.

Proyecto individual de Orlando Medina Guzmán (grupo J-305, Programación de Dispositivos Móviles).

## Qué incluye

- **Roles:** administrador (catálogo, unidades, vendedores y tablero) y vendedor (consulta, ventas e historial propio). Los permisos se validan en la API.
- **Catálogo e inventario:** marcas con logotipo, modelos con especificaciones e imagen, unidades con número de serie único (alta individual o por lote), filtros por marca, precio y RAM, y orden por precio.
- **Ventas:** carrito, pago en efectivo con cambio o tarjeta simulada, historial y detalle. La venta, el pago y el inventario se guardan en una sola transacción.
- **Tablero:** ventas acumuladas, unidades vendidas, unidades disponibles y modelos registrados.
- **Asesor:** conversación sobre uso y presupuesto, hasta tres recomendaciones, prioridad de la marca pedida y comparación de modelos. DeepSeek ordena los candidatos y, si no responde, se aplican reglas locales.

Los pagos son simulados: la aplicación no solicita ni guarda datos bancarios.

## Arquitectura

```mermaid
flowchart LR
    APP["App móvil<br/>React Native + Expo"] -->|"JWT"| API["API ASP.NET Core<br/>Azure Container Apps"]
    APP -->|"inicio de sesión"| AUTH["Supabase Auth"]
    API --> DB[("PostgreSQL<br/>Supabase")]
    API --> STG["Supabase Storage"]
    API --> DS["DeepSeek"]
```

| Carpeta | Contenido |
|---|---|
| `mobile/` | App React Native (Expo, Expo Router, TypeScript, Zustand, React Hook Form y Zod). |
| `api/` | API ASP.NET Core (.NET 11) con Entity Framework Core; módulos `Inventory`, `Advisor` y `Users`, cada uno con Controllers, Services y Repositories. |
| `database/` | Esquema inicial (`schema.sql`) y migraciones incrementales. |
| `tests/` | Pruebas de la API (xUnit). Las de la app están en `mobile/tests/`. |
| `odd/` | Notas de las tareas del desarrollo. |

## Ejecución local

**Requisitos:** .NET SDK 11, Node.js y un proyecto de Supabase.

**API.** Guarda la configuración con User Secrets desde `api/` (nunca en archivos versionados) y ejecuta:

```sh
dotnet user-secrets set "ConnectionStrings:Caelestia" "<cadena del Session pooler de Supabase>"
dotnet user-secrets set "Supabase:Url" "https://<PROJECT_REF>.supabase.co"
dotnet user-secrets set "Supabase:ServiceRoleKey" "<clave secreta de servidor>"   # administración de vendedores
dotnet user-secrets set "DeepSeek:ApiKey" "<clave>"                                # opcional: ranking del asesor
dotnet run --project api/Api.csproj
```

Swagger está en `/swagger` y los controles de salud en `/health` y `/health/database`. Para guardar imágenes, crea un bucket público `catalog-images` en Supabase Storage. El esquema se aplica con `database/schema.sql` y las migraciones de `database/migrations/`, cada una una sola vez.

**App móvil.** En `mobile/` define en `.env.local` las variables `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ver `.env.example`) y ejecuta:

```sh
npm install
npm start
```

Abre la app con Expo Go o con una compilación de desarrollo. La clave de servidor de Supabase y la de DeepSeek solo se usan en la API.

## Pruebas

```sh
dotnet test CaelestiaPOS.sln                       # API
cd mobile && node --test tests/*.test.mjs          # app
cd mobile && npm run typecheck && npm run lint
```

Las pruebas de integración con PostgreSQL (venta concurrente y rendimiento) se activan con `CAELESTIA_RUN_POSTGRES_TESTS=1` y requieren Docker.

## Despliegue

La API se empaqueta con `api/Dockerfile`, se publica en Azure Container Registry y se ejecuta en Azure Container Apps. La app se distribuye como APK interna y con Expo Go; los cambios de JavaScript se publican con EAS Update en la rama `preview` (`mobile/eas.json`).

## Documentación

El avance por requerimiento está en [`CHECKLIST.md`](CHECKLIST.md).
