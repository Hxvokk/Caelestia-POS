# Rediseño del inicio de sesión con el agujero negro
Rama: feat/semana-5-integracion. Autor: Orlando Medina Guzmán. Estado: fase estática, movimiento con Animated y experimento con Skia implementados; falta validación visual del usuario.
Archivos de referencia del usuario (fuera del repo): Downloads/Caelestia_Login (instrucciones y capturas). Los fondos ya están en `mobile/assets/login/`.

## Specs
- S1: "Prioridad: mantener la silueta exacta de la ilustración. El horizonte de sucesos permanece fijo; no rotar, deformar ni hacer pulsar toda la imagen."
- S2: "Flujo del plasma: usa máscaras alineadas con las bandas existentes y anima una textura luminosa, gradiente o desplazamiento UV localizado. Las trayectorias deben seguir el arco superior y el disco frontal, con continuidad visual. No usar partículas como sustituto del disco."
- S3: "Implementa primero un brillo viajero sutil sobre la imagen base. Si el resultado es satisfactorio, añade variación localizada de textura. Esto simula flujo; no es una simulación física del plasma."
- S4: "Ciclos orientativos de 12–25 s, sin saltos al reiniciar; intensidad baja y variaciones de opacidad moderadas."
- S5: "Efectos animados enmascarados sobre el disco, nunca sobre el centro oscuro."
- S6: "Estrellas opcionales, escasas y con parpadeo lento. No generar cientos de nodos React por fotograma."
- S7: "Entrada del formulario opcional de 300–400 ms, sin retrasar su uso."
- S8: "Respetar movimiento reducido: mostrar imagen estática, sin parallax ni bucles. Pausar efectos al salir del login o cuando AppState no esté activo; liberar recursos al desmontar."
- S9: "Animar en UI/GPU cuando sea posible; no actualizar estado React por fotograma. Reutilizar texturas, máscaras y objetos gráficos."
- S10: "El fondo debe ignorar eventos táctiles y quedar excluido del árbol de accesibilidad."
- S11: "No actualices Expo ni introduzcas dependencias nativas incompatibles sin aprobación." / "No cambies el backend, contratos de API, sesiones, roles, permisos, navegación ni reglas de cuentas activas."
- S12: "Parallax opcional: [...] omitir si añade complejidad o consumo." (se omite)

## Tasks
- T1 [S10] Fase estática: fondos por tema con fundido, degradados de integración, formulario con iconos y teclado. Ruta: inline. Commit: 3413f04. Hecho.
- T2 [S1-S9, S11] Movimiento del login: brillo viajero sutil sobre el disco (sin tocar el centro oscuro), movimiento reducido, pausa con AppState, limpieza al desmontar y entrada opcional del formulario. Ruta: inline (el worker no estuvo disponible: «Writer repository preparation was unavailable»). Implementado: brillo viajero con `Animated` (native driver), movimiento reducido, pausa con AppState, entrada del formulario. No hecho: máscaras alineadas con las bandas (S2, el brillo es un resplandor suave sin máscara), estrellas (S6) ni parallax (S12). tsc y lint limpios; sin comprobar visualmente.
- T4 [S2, S5, S9] Experimento con Skia (aprobado por el usuario: "probemos con skia a ver que tanto cambio segun como tenia que quedar el archivo md"): shader que usa la propia ilustración como máscara (luminosidad + distancia al horizonte) para mover el plasma sin tocar el centro oscuro. Ruta: inline. Dependencias: @shopify/react-native-skia, react-native-reanimated y react-native-worklets (versiones de Expo SDK 58); versión de la app 1.1.0 para que una actualización con módulos nativos no llegue a instalaciones sin ellos. Respaldo: si Skia o el shader fallan, se usa el brillo de T2. tsc, lint y export de Android limpios; sin validar en pantalla. Hecho.
- T3 Validación visual del usuario en Expo Go (ambos temas, teclado abierto, movimiento reducido). Ruta: usuario. Pendiente.

## Log
- L1 (usuario): "revisa el archivo .md y las referencias de la siguiente ruta /Users/hxvok/Downloads/Caelestia_Login es lo que quiero hacer en la pantalla de login"
- L2 (usuario): "solo me interesa hacer el punto dos de lo que propones. el punto 1 no lo contemples. el punto 3 lo dejamos pendiente para mañana" (punto 2 = usar un worker para las piezas independientes del login que faltan; la animación es lo que queda)
