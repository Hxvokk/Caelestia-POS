# Revisión inicial del catálogo

Archivo revisado: `Laptops_Mexico_2026-11-17.xlsx`
Fecha indicada en el archivo: 17 de noviembre de 2026

## Cobertura

El libro contiene 82 configuraciones de siete marcas. Declara cinco candidatos por marca en cada una de las cuatro categorías de uso. Los candidatos se pueden compartir entre categorías, por eso hay 82 fichas únicas y no 140.

| Marca | Configuraciones |
|---|---:|
| Apple | 9 |
| ASUS | 13 |
| Acer | 12 |
| Dell | 13 |
| HP | 13 |
| Lenovo | 12 |
| MSI | 10 |
| **Total** | **82** |

## Completitud estructural

- Las 82 filas tienen SKU, precio positivo, CPU, núcleos, almacenamiento positivo y GPU.
- No hay SKU duplicados dentro de una misma marca.
- Las 82 filas tienen enlaces a la oferta/precio, al procesador y a una imagen.
- 79 filas tienen enlace a una ficha oficial del modelo; faltan tres:
  - Acer Extensa 15 EXO15-71-50KC (`NX.EMAAL.001`)
  - Acer Extensa 15 (`NX.EMAAL.002`)
  - Acer Aspire 7 (`NH.QX6SA.005-ROW`)
- Las 82 imágenes se marcan como **sin permiso explícito de reutilización confirmado**. No incorporarlas a la app hasta resolver derechos.
- Hay datos legítimamente ausentes en algunos fabricantes/modelos, como hilos, RAM convencional o VRAM. Deben convertirse a `NULL`, no guardarse como texto “no disponible”.

## Clasificaciones que requieren revisión

Las categorías son referencias de orientación, no filtros absolutos. Aun así, conviene revisar estas etiquetas antes de usar el catálogo en recomendaciones:

- Diez asignaciones de Apple a videojuegos o diseño/edición corresponden a GPU integrada, no dedicada.
- Acer Aspire Lite 15 (`NX.DE2AA.001-ROW`) está marcada para oficina/estudio, pero tiene 128 GB de almacenamiento frente a la referencia de 256 GB.

## Límites de esta revisión

Se comprobaron la estructura, duplicados, valores básicos y presencia de enlaces. También se consultaron puntualmente las fichas oficiales de Apple para MacBook Neo y MacBook Pro M6; esto no equivale a verificar individualmente las 82 configuraciones, sus precios vigentes ni sus imágenes.

## Preparación para la base

El esquema operacional no almacenaba SKU, procedencia del precio ni referencias de imágenes. Se añadieron `codigo_sku`, `fuente_precio`, `fecha_consulta_precio`, `imagen_url`, `fuente_imagen_url`, `terminos_imagen_url` y `estado_permiso_imagen`; la aplicación y el esquema inicial se actualizaron. Las imágenes se referencian mediante URL externa, no se descargan ni se copian al repositorio. El permiso permanece como `no_confirmado`.

El usuario aprobó utilizar las referencias externas a fotos en el prototipo académico. Las etiquetas/justificaciones de categoría se mantienen en el Excel y no se importan a la tabla de modelos. No se insertaron filas del catálogo en Supabase.

Se preparó `database/import/catalog_79_candidate.sql` con las 79 filas que tienen enlace a ficha oficial. El lote conserva enlaces externos de oferta, ficha, imagen y términos; normaliza los datos “no disponible”, “no aplica” y “—” a `NULL`; usa `no_confirmado` para los derechos de imagen; e inserta solo modelos, nunca unidades ni números de serie. Es un candidato para revisión y no debe ejecutarse antes de aplicar la migración 002 y revisar el contenido.
