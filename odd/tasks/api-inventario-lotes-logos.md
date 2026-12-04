# API de inventario: reglas de modelos, imagen en ventas, logos, lotes y tope del asesor
Rama: feat/pantalla-administracion (apilada). Autor: Orlando Medina Guzmán. Estado: implementado y verificado (dotnet test 114 ok, tsc y lint limpios); falta aplicar la migración 003, probar en el celular y hacer commits.

## Specs
- S1: "Con los pendientes de la api haz el punto 1, el 2." (1 = la API exige niveles de CPU y GPU y rechaza memoria unificada fuera de Apple; 2 = imagen del modelo en el detalle de venta)
- S2: "El punto 3 queda fuera de alcance y ya no se hara" (carrusel de imágenes)
- S3: "En la seccion de lo que salio despues todo eso quiero que si se haga" (5 = logos de marcas; 6 = alta de unidades por lote con series generadas y validadas en el servidor; 7 = tope del presupuesto del asesor validado en la API)
- S4: "al momento de cambiarla la sesion se tiene que cerrar y tener que volver a iniciar sesion"
- S6: "hay modelos de laptop con el mismo nombre, aunque sean diferentes especificaciones las que tengan se puede confundir y pensar que estan duplicados" (elegido: mostrar specs clave junto al nombre y que la API rechace duplicados exactos)
- S5: Pruebas del asesor con DeepSeek real: pendiente de que el usuario recargue saldo y entregue la clave.

## Tasks
- T1 (S4) Cambio de contraseña cierra la sesión y pide iniciar sesión de nuevo — móvil — hecho; commit: pendiente
- T2 (S1) Niveles CPU/GPU obligatorios y memoria unificada solo Apple en la API, con pruebas — API — hecho (con pruebas); commit: pendiente
- T3 (S1) Imagen del modelo en los artículos del detalle de venta — API + móvil — hecho (con pruebas); commit: pendiente
- T4 (S3) Tope del presupuesto del asesor validado en la API, con pruebas — API — hecho (con pruebas); commit: pendiente
- T5 (S3) Alta de unidades por lote con series generadas y únicas en el servidor — API + móvil — hecho (con pruebas); commit: pendiente
- T6 (S3) Logos de marcas: migración, API de carga y pantallas móviles — BD + API + móvil — hecho (con pruebas); requiere aplicar database/migrations/003_add_brand_logo.sql antes de reiniciar la API; commit: pendiente

- T7 (S6) Mostrar specs clave junto al nombre del modelo en las listas de la app — móvil — commit: pendiente
- T8 (S6) La API rechaza un modelo con la misma marca, nombre y especificaciones exactas — API — commit: pendiente

## Log
- L1: "con respecto a la consulta que me diste me devolvio count 8. Con los pendientes de la api haz el punto 1, el 2. El punto 3 queda fuera de alcance y ya no se hara, Las pruebas del asesor con la ia real como habia dicho que iba a usar deepseek primero falta que haga topup para la api key y pasartela, eso queda pendiente, ademas de eso no se si falta configurar algo o solo agregarla al .env. En la seccion de lo que salio despues todo eso quiero que si se haga, Con respecto a lo del cambio de contraseña al momento de cambiarla la sesion se tiene que cerrar y tener que volver a iniciar sesion"
- L2: "tambien me he dado cuenta que hay modelos de laptop con el mismo nombre, aunque sean diferentes especificaciones las que tengan se puede confundir y pensar que estan duplicados" -> opcion elegida: "Mostrar specs y además evitar duplicados exactos"
