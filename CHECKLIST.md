# Checklist de Caelestia POS

Guía de avance basada únicamente en [Caelestia POS - Documentación](Documentacio%CC%81n%20y%20contexto/Caelestia%20POS%20-%20Documentacio%CC%81n.md). Marca una casilla solo cuando la función esté implementada y verificada en el alcance indicado; tener un endpoint no significa que el flujo móvil esté terminado.

**Estados:** `[x]` terminado y verificado · `[ ]` pendiente · **Parcial** = existe una parte, falta completar o probar el flujo.

## Resumen

- [x] Estructura separada: aplicación móvil en `mobile/` y backend en `api/`.
- [x] Inicio/cierre de sesión y lectura del rol validado por la API para mostrar administración solo al administrador.
- [x] Catálogo, administración, ventas, historial, asesor con comparación y rediseño completo (claro/oscuro) implementados y probados manualmente en Expo Go.
- **Parcial** — Dashboard: implementado; falta revisar sus valores con datos del entorno.
- [ ] Ronda manual consolidada final y evidencias para la demostración.

## Pendiente para el cierre

- Pruebas contra PostgreSQL real de lo que solo se probó con fakes: alta por lote, detección de duplicados y consulta del precio máximo del asesor.
- Medición de extremo a extremo con 500 unidades desde Expo Go/API/Supabase (la consulta de backend en PostgreSQL temporal ya cumple menos de 3 s).
- Revisión final de seguridad, configuración, datos enviados a DeepSeek y errores visibles.
- Fusionar la cadena de PR #3 a #8 en orden.

## Semana 1 — Definición y planeación

- [x] Definir objetivos, alcance, roles, requerimientos y casos de uso.
- [x] Definir arquitectura móvil, backend y base de datos.
- [x] Preparar wireframes de los flujos principales.

## Semana 2 — Acceso e inventario

### Acceso y cuentas

- [x] **RF-01** Iniciar y cerrar sesión con correo y contraseña mediante Supabase Auth en la app.
- [x] Guardar y restaurar la sesión móvil con almacenamiento seguro.
- [x] **RF-02** Validar en el backend el JWT, el perfil activo y el rol del usuario.
- [x] Crear/verificar en Supabase las cuentas iniciales de administrador y vendedor con sus perfiles activos; el administrador inicial se aprovisiona manualmente.
- [x] Aplicar navegación y opciones de inventario distintas según el rol; la API vuelve a verificar permisos.
- [x] **RF-18** Permitir al administrador listar y crear vendedores, y activar/desactivar sus cuentas sin borrar su historial.
- [x] **RF-19** Permitir al usuario cambiar voluntariamente su contraseña desde Mi perfil mediante Supabase Auth.
- [x] Configurar `Supabase:ServiceRoleKey` en User Secrets y probar la creación/activación de vendedores en el proyecto Supabase.
- [x] Probar el cambio de contraseña desde la app con una cuenta Supabase real.

### Marcas, modelos y unidades

- [x] **RF-03** Consultar y administrar marcas desde móvil; la API impide eliminarlas cuando tienen modelos asociados.
- [x] **RF-04** Consultar, crear, modificar y eliminar modelos desde móvil; la API impide borrar modelos con unidades.
- [x] **RF-05** Registrar unidades desde móvil con un número de serie único validado por la API.
- [x] **RF-06** Modificar y eliminar unidades disponibles desde móvil; la API protege unidades vendidas o con historial.
- [x] **RF-07** Mostrar catálogo, detalle, búsqueda y números de serie disponibles, incluidos modelos sin unidades disponibles.
- [x] **RF-07** Filtrar por marca, precio, procesador/chip, memoria mínima y disponibilidad.
- [x] **RF-03–RF-06** Proporcionar pantallas móviles de administración para marcas, modelos y unidades; los permisos se validan también en backend.
- [x] **RF-21** Selección, vista previa y carga JPEG/PNG/WebP (máx. 5 MB) con validación de firma y rol; verificado con el bucket público `catalog-images`.
- [x] Probar en Android catálogo, administración de inventario/vendedores y perfil, conectados a Supabase y la API con registros reales mediante Expo Go.
- [ ] Verificar en móvil que los datos opcionales no publicados o no aplicables queden sin especificar y no se inventen.
- [x] Probar con modelos y números de serie reales y verificados; no usar unidades ficticias.

## Semana 3 — Ventas, pagos e historial

- [x] **RF-09, RF-12** Calcular en backend el total a partir de las unidades y precios registrados; registrar ventas aprobadas, detalles, pago e inventario de forma transaccional.
- [x] **RF-10** Calcular en backend el cambio para pagos en efectivo.
- [x] **RF-11** El backend y la app ya admiten escenarios aprobados/rechazados para débito y crédito sin datos bancarios; flujo verificado en Expo Go.
- [x] **RF-12** Las ventas aprobadas se persisten transaccionalmente y el rechazo del backend no escribe datos; verificado desde la app.
- [x] **RF-08** La API y el carrito móvil admiten varias unidades; verificado en Expo Go.
- [x] **RF-08** Verificado en Expo Go el carrito móvil para agregar y quitar una o varias unidades disponibles.
- [x] **RF-10** Verificado en Expo Go el pago en efectivo y la captura del monto recibido.
- [x] **RF-11** Verificado en Expo Go la selección de aprobación/rechazo para débito y crédito, sin solicitar datos bancarios.
- [x] **RF-11** Implementar en backend el escenario de tarjeta rechazada y asegurar que no cree venta, pago ni cambie inventario.
- [x] **RF-12** Verificado en Expo Go el resultado de venta aprobada o pago rechazado.
- [x] **RF-13** API de historial/detalle e interfaz móvil implementadas y verificadas manualmente en Expo Go.
- [x] **RF-13** Verificado en Expo Go historial y detalle: administrador ve todas las ventas; vendedor solo las propias.
- [x] **RF-12, RF-13** Verificado: que pagos rechazados no aparezcan en el historial ni cambien inventario.

## Semana 4 — Asesor de laptops

- [x] **RF-15** Formulario móvil de presupuesto y necesidades, con requisitos opcionales de software, resolución, RAM, almacenamiento y GPU; el presupuesto tiene tope validado en app y API.
- [x] **RF-16, RF-17** El backend consulta únicamente modelos con unidades disponibles y dentro del presupuesto; presenta hasta tres con coincidencias y limitaciones.
- [x] **RF-17** DeepSeek se configura solo en el backend, se invoca bajo demanda y su respuesta se restringe a los candidatos elegibles; verificado con la clave real.
- [x] **RF-17** Sin clave, con fallo o respuesta inválida se usa el ordenamiento local; sin candidatos se informa que no hay resultados.
- [x] Comparación y preguntas sobre los modelos recomendados (`POST /api/advisor/compare`), con respuesta por tipo de pregunta y rechazo de temas ajenos; respaldo local incluido.
- [x] **RNF-11** No se envían identificadores de usuario ni números de serie; se redactan correos y teléfonos de los textos.

## Semana 5 — Dashboard, pruebas e integración

- **Parcial** — **RF-14** Dashboard administrativo implementado con las cuatro métricas y endpoint protegido; falta verificación manual final en Expo Go y revisar valores con datos del entorno.
- **Parcial** — **RF-20** Cada métrica navega al historial, unidades filtradas o lista de modelos; falta verificación manual final en Expo Go.
- **Parcial** — Hay pruebas automatizadas para API, reglas de negocio y permisos; faltan pruebas de integración en entorno Supabase y revisión final.
- [x] Verificados en Android los flujos de administrador y vendedor (ventas, historial, administración, asesor).
- **Parcial** — Pruebas automatizadas cubren respuestas fallidas/malformadas de DeepSeek y errores/configuración ausente de Supabase Storage; falta verificar errores visibles en los flujos móviles y la conexión real.
- [ ] Preparar evidencias de ejecución y pruebas para la demostración final.

## Requisitos no funcionales y cierre

- **Parcial** — **RNF-05** La API organiza controllers, services y repositories para inventario; falta aplicar/verificar la estructura en los módulos restantes.
- **Parcial** — **RNF-04, RNF-08** La app tiene formularios validados, estados de carga y mensajes de error en los flujos existentes; falta cubrir las pantallas aún pendientes.
- [x] **RNF-03** Las contraseñas se gestionan con Supabase Auth y no se guardan en las tablas comerciales.
- [x] La API se ejecuta localmente durante el desarrollo; no desplegarla públicamente en esta etapa.
- **Parcial** — **RNF-01** La consulta backend de 500 unidades sintéticas en PostgreSQL temporal cumple el objetivo menor a 3 s; falta medir la respuesta de extremo a extremo con Expo Go/API/Supabase.
- [x] **RNF-02** Mantener la API local para esta etapa; si se prepara una demostración desplegada, exigir HTTPS.
- [x] **RNF-06** Prueba de integración con dos solicitudes concurrentes para una unidad en PostgreSQL temporal: una venta queda registrada, la otra entra en conflicto y solo hay un detalle/pago.
- **Parcial** — Las claves se configuran en backend con User Secrets y no se exponen al cliente móvil; la búsqueda de patrones de claves en archivos versionados no encontró coincidencias. Falta revisión manual final de configuración y versionado.
- [x] **RNF-09** Probar la aplicación en un dispositivo Android compatible con la versión de Expo utilizada.
- [x] **RNF-10** Pruebas automatizadas y revisión manual en Expo Go: las recomendaciones usan solo datos del catálogo.
- **Parcial** — **RNF-11** Pruebas automatizadas verifican invocación bajo demanda y ausencia de números de serie en el payload; falta la verificación manual final de datos transmitidos.
- [x] **RNF-12** La pantalla de pago ofrece resultados simulados y solo captura efectivo; sin campos de tarjeta, confirmado en Expo Go.
- [x] Ejecutar pruebas automatizadas de backend y frontend después de cada módulo implementado.

## Verificación técnica más reciente

Registrada el 8-12-2026:

- [x] `dotnet test tests/Api.Tests/Api.Tests.csproj` — 193 aprobadas, 2 de PostgreSQL optativas omitidas.
- [x] `npx tsc --noEmit` y `npx expo lint` en `mobile/` — sin errores ni advertencias.
- [x] Pruebas manuales en Expo Go: venta completa, historial por rol, asesor con DeepSeek real y comparación, cambio de contraseña con cierre de sesión, logos de marcas, duplicados exactos, alta por lote.
- [ ] Repetir las pruebas PostgreSQL optativas (últimas ejecutadas en noviembre de 2026; requieren Docker/OrbStack).

## Próximo paso

Pruebas contra PostgreSQL real del alta por lote y duplicados, revisar el dashboard con datos reales, ronda manual consolidada con evidencias y medición con 500 unidades.
