# Rediseño visual «Caelestia — Celestial UI»
Rama: feat/semana-5-integracion. Autor: Orlando Medina Guzmán. Estado: T1 a T7 implementados y subidos a la rama (sin desplegar); T8 con la revisión estática hecha. Falta la validación del usuario en dispositivo y un solo despliegue de la API y de la app.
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
- T1 [S2-S5, S6] Fase 1 base: tokens (`surfaceElevated`, `imageSurface`, `focus`, radios, `softShadow`) y componentes `ProductImage`, `SpecLine`, `StatusBadge`, `SurfaceCard`; 10 fotos y 2 copias de SpecLine sustituidas. Inline (el worker no estuvo disponible, 3 intentos en total). Hecho.
- T2 [S1, S7] Fase 2: encabezado orbital en SVG (tokens `header*`, claro y oscuro) y cápsula en la barra inferior. Hecho. Límite: el encabezado no se compacta al desplazar.
- T3 Fase 3: Inicio del administrador con tarjeta principal, tarjetas compactas, fila de modelos y contadores animados (700 ms, respeta reducir movimiento). Hecho.
- T4 Fase 3b [S11] Asesor como chat de texto con los endpoints existentes: presupuesto leído del mensaje (pregunta si falta; 21 casos verificados), toque abre el detalle, pulsación larga selecciona, chips de preguntas con 2 o más modelos, tabla ampliada, esfera `AIOrb`, `expo-image` con caché, ajuste mínimo del prompt de DeepSeek con prueba (195 pruebas ok; requiere redesplegar la API). Hecho.
- T5 [S12] Fase 4: tarjetas del catálogo más compactas y zoom por gestos de la única foto del detalle (`ImageZoomModal`). Hecho.
- T6 Fase 5: animación de entrada del resultado de venta e iconos por método de pago en el historial; carrito y pago solo heredan el sistema (sin referencias propias). Hecho con alcance acotado.
- T7 [S10] Fase 6: Perfil con iniciales del correo y selector de tema con iconos; Vendedores con iniciales e interruptor contrastante; Unidades con serie monoespaciada sin truncar; logos de marcas sobre fondo neutro. Hecho.
- T8 Fase 7: revisión estática hecha (contraste de tokens calculado y ajustado; tsc, lint, export de Android y 195 pruebas ok). Pendiente del usuario: validar en dispositivo (ambos temas y Sistema, iPad y celular), rendimiento en Android real y un solo despliegue (imagen de la API v2 en Azure y `eas update`). Límites conocidos: botón primario en oscuro con 3,95:1 (paleta previa).

## Fase de paleta y encabezado celestial (documento Caelestia_POS_Paleta.md)
Referencias del usuario (fuera del repo): Downloads/Caelestia_POS_Paleta_Actualizada.zip (documento, 4 WebP de encabezado y 15 imágenes).
- S13: "Implementa una identidad visual consistente en los modos claro, oscuro y sistema, respetando las referencias visuales generadas." / "Centraliza la paleta, los estilos y los componentes reutilizables. Evita duplicar código entre pantallas."
- S14: "No modifiques las funcionalidades existentes, los datos, las reglas de negocio ni la estructura de navegación. Recuerda que únicamente existe una fotografía por modelo"
- S15 (decisiones del usuario): "1. el asesor se queda como chat 2. Para la barra inferior hagamos lo que propones 3, Si aplica degradados 4, esta bien el orden" (barra fija con esquinas superiores redondeadas; degradados en botones y tarjetas destacadas; publicar una sola vez al final).
- T9 Fase 1 paleta: HECHO. Tokens del documento con los roles correctos, 7 tokens nuevos, degradados centrales (`useGradients`) y texto de acento; variantes más oscuras de los semánticos claros para llegar a 4,5:1.
- T10 Fase 2 encabezado: HECHO. 4 WebP en `assets/headers`, `CelestialHeader` (planeta u órbitas, intensidad suave, regreso en la fila del título), `BrandHeader` como envoltorio. Contraste de títulos sobre los WebP medido (peor caso 5,5:1; el subtítulo oscuro se aclaró).
- T11 Fase 3 componentes: HECHO en lo principal. `GradientBackground`, `PrimaryButton` con degradado, `SearchField`, `FilterChip`; PrimaryButton en 10 pantallas y todos los botones de administración. Quedan estilos sin uso y copias menores (selector de tema, insignias de estado).
- T12 Fase 4: HECHO. Barra inferior fija con esquinas redondeadas, Inicio con tarjeta contenedora, Detalle con disponibilidad junto al nombre y precio junto a la cantidad.
- T13 Fase 5: HECHO. Esfera con la paleta del documento y 5 filamentos.
- T14 Fase 6 cierre: HECHO salvo la actualización de la app, pendiente de publicar. tsc, lint, export de Android y 195 pruebas de la API ok. Falta la validación visual del usuario (claro, oscuro y Sistema; iPad y celular).

## Log
- L1 (usuario): "Lee completamente el archivo `Caelestia_POS_Contexto_Rediseno.md` y analiza todas las imágenes de referencia incluidas en la carpeta correspondiente. Utiliza este documento como contexto y dirección artística para mejorar el diseño visual de Caelestia POS. [...] No modifiques la lógica de negocio, la autenticación, los permisos, la base de datos ni las funcionalidades existentes. Ten especial cuidado con la compatibilidad entre los modos claro, oscuro y sistema. Presenta un plan de implementación por fases,"
- L2 (usuario): "las referencias estaban mal, ya agregue las nuevas, ademas ten en cuenta que hay elementos que no existen en mi aplicacion esos no lo tomes en cuenta"
- L3 (usuario): "1. si 2. Seria agregar mas campos a la base de datos, asi que no, adaptalo para que funcione con lo que tenemos actualmente 3. Si, esta bien. e incluso estaba pensando que el asesor solo le escribas que no tengas que llenar un formulario. como si fuera un chatbot mas bien 4. Me gusta la idea 5. la cache y vibracion que funcion harian?"
