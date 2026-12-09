-- Quita de modelos_laptop las columnas de procedencia que ninguna pantalla ni regla de negocio usa.
-- imagen_url se conserva: es la foto del modelo.
--
-- ANTES DE EJECUTAR: esta migración borra datos y no se puede deshacer. Primero crea una copia
-- de respaldo; puedes borrarla cuando confirmes que todo funciona.

BEGIN;

CREATE TABLE modelos_laptop_metadata_respaldo AS
SELECT id, fuente_precio, fecha_consulta_precio, fuente_especificaciones,
       fuente_imagen_url, terminos_imagen_url, estado_permiso_imagen
FROM modelos_laptop;

ALTER TABLE modelos_laptop
    DROP CONSTRAINT IF EXISTS ck_modelos_laptop_estado_permiso_imagen,
    DROP COLUMN IF EXISTS fuente_precio,
    DROP COLUMN IF EXISTS fecha_consulta_precio,
    DROP COLUMN IF EXISTS fuente_especificaciones,
    DROP COLUMN IF EXISTS fuente_imagen_url,
    DROP COLUMN IF EXISTS terminos_imagen_url,
    DROP COLUMN IF EXISTS estado_permiso_imagen;

COMMIT;

-- Cuando verifiques la app, borra el respaldo:
-- DROP TABLE modelos_laptop_metadata_respaldo;
