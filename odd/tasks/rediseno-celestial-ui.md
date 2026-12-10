# Rediseño visual «Caelestia — Celestial UI»
Rama: feat/semana-5-integracion. Autor: Orlando Medina Guzmán. Estado: Fase 1 y asesor como chat (T4) hechos, falta validación visual; siguen T2, T3 y T5 a T8.
Documento de contexto del usuario (fuera del repo): Downloads/Caelestia_POS_Rediseno_Referencias.zip (Caelestia_POS_Contexto_Rediseno.md + capturas) y 6 referencias nuevas en Downloads (Inicio, Catálogo, Detalle, Historial, Asesor, Perfil).

## Specs
- S1: "Evolucionar la interfaz móvil existente hacia una identidad tecnológica, minimalista y premium, denominada provisionalmente **Caelestia — Celestial UI**. No rehacer la aplicación ni cambiar su lógica de negocio."
- S2: "**Cada modelo tiene una sola fotografía.** Conservar el archivo original y su contenido. [...] Los fondos blancos deben integrarse mediante un contenedor neutro intencional, incluso en modo oscuro."
- S3: "Crear o reutilizar `ProductImage`: relación de aspecto preservada (`contain`), fondo neutro uniforme, bordes redondeados, variantes de tamaño, caché, carga progresiva cuando sea viable, skeleton y fallback de error."
- S4: "Centralizar tokens semánticos: fondo, superficie, superficie elevada, borde, texto principal/secundario, primario, éxito, error, foco y estados deshabilitados." / "Conservar logotipo, azul principal, identidad y opciones Claro, Oscuro y Sistema."
- S5: "Reutilizar componentes existentes en lugar de duplicarlos." (SpecLine, FilterChip y SearchBox están copiados entre pantallas)
- S6: "Ten especial cuidado con la compatibilidad entre los modos claro, oscuro y sistema." / "No modifiques la lógica de negocio, la autenticación, los permisos, la base de datos ni las funcionalidades existentes."
- S7: "Respetar preferencias de movimiento reducido, lector de pantalla, tamaños de fuente, teclado, safe areas y pantallas pequeñas." / áreas táctiles de al menos 48 dp.
- S8: "Valida primero diseños estáticos en ambos temas y después incorpora animaciones."
- S9 (usuario): "ten en cuenta que hay elementos que no existen en mi aplicacion esos no lo tomes en cuenta" (se ignoran: campana, favoritos, menú Ordenar del catálogo, carrusel, tarjetas de totales del historial, flecha de tendencia, lápiz de editar).
- S10 (usuario): "Seria agregar mas campos a la base de datos, asi que no, adaptalo para que funcione con lo que tenemos actualmente" (Perfil: correo y rol, sin nombre).
- S11 (usuario): "Si, esta bien. e incluso estaba pensando que el asesor solo le escribas que no tengas que llenar un formulario. como si fuera un chatbot mas bien" (chips Oficina, Programación, Videojuegos y Diseño; asesor tipo chat, solo texto: pendiente de diseño aprobado).
- S12 (usuario): "Me gusta la idea" (zoom por gestos de la única foto en el detalle).

## Tasks
- T1 [S2-S5, S6] Fase 1 base: tokens (`surfaceElevated`, `imageSurface`, `focus`, radios y sombras) en theme.ts; componentes compartidos `SurfaceCard`, `ProductImage`, `SpecLine`, `StatusBadge` en `mobile/src/shared/ui`; sustituir las fotos de producto sueltas y las copias de SpecLine. Sin cambios de lógica. Ruta: inline (el worker no estuvo disponible dos veces: «Writer repository preparation was unavailable»). Hecho y subido (f678b3a + expo-image en 43db5cf): tokens `surfaceElevated`, `imageSurface`, `focus`, `radius`, `softShadow`; `ProductImage`, `SpecLine`, `StatusBadge`, `SurfaceCard` en `shared/ui`; 10 fotos de producto y 2 copias de SpecLine sustituidas. tsc, lint y export de Android limpios; sin validar en pantalla. `StatusBadge` y `SurfaceCard` aún sin uso (se usan desde la Fase 2).
- T2 [S1, S7] Fase 2: `ScreenHeader` orbital (SVG, sin planetas) y barra inferior con cápsula activa. Ruta: inline o worker. Pendiente.
- T3 Fase 3: Inicio (tarjeta principal de ventas + tarjetas compactas) y esfera `AIOrb`. Pendiente.
- T4 Fase 3b [S11] Asesor como chat de texto (decisiones del usuario: requisitos opcionales fuera como campos; si falta el presupuesto el asistente lo pregunta; toque abre el detalle; pulsación larga selecciona (tope = modelos mostrados); chips de preguntas activos con 2 o más modelos; tabla comparativa ampliada; expo-image sí, vibración descartada). Ruta: inline. Hecho en 9a299ba y anteriores (lectura de presupuesto verificada con 21 casos, esfera AIOrb, ComparisonTable, RecommendationCard, ChatBubble, ChatComposer) y ajuste mínimo del prompt de DeepSeek con prueba (195 pruebas ok; requiere redesplegar la API). Sin ver en pantalla ni probar contra la API real.
- T5 Fase 4: Catálogo y Detalle (tarjeta compacta, cuadrícula 2×2, precio + cantidad, zoom). Pendiente.
- T6 Fase 5: Carrito, pago, resultado e historial. Pendiente.
- T7 Fase 6: Perfil y administración. Pendiente.
- T8 Fase 7: validación (ambos temas y Sistema, accesibilidad, rendimiento en Android real). Pendiente.

## Log
- L1 (usuario): "Lee completamente el archivo `Caelestia_POS_Contexto_Rediseno.md` y analiza todas las imágenes de referencia incluidas en la carpeta correspondiente. Utiliza este documento como contexto y dirección artística para mejorar el diseño visual de Caelestia POS. [...] No modifiques la lógica de negocio, la autenticación, los permisos, la base de datos ni las funcionalidades existentes. Ten especial cuidado con la compatibilidad entre los modos claro, oscuro y sistema. Presenta un plan de implementación por fases,"
- L2 (usuario): "las referencias estaban mal, ya agregue las nuevas, ademas ten en cuenta que hay elementos que no existen en mi aplicacion esos no lo tomes en cuenta"
- L3 (usuario): "1. si 2. Seria agregar mas campos a la base de datos, asi que no, adaptalo para que funcione con lo que tenemos actualmente 3. Si, esta bien. e incluso estaba pensando que el asesor solo le escribas que no tengas que llenar un formulario. como si fuera un chatbot mas bien 4. Me gusta la idea 5. la cache y vibracion que funcion harian?"
