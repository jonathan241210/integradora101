# Plan técnico · 019 · Correcciones de la app tras la presentación

- Spec: [mobile-019](../specs/019-visitor-presentation-fixes.md)
- Estado de spec: En progreso
- Aprobación técnica y autorización de la secuencia: persona solicitante, 2026-12-03

## Diseño

| Área | Archivos o módulos previstos | Cambio |
|---|---|---|
| Registro y recuperación | Rutas de registro y recuperación, `authForm`, `httpAuthRepository`, pantallas de acceso | Compartir la validación por paso y en el envío. Aplicar los límites y las reglas de contraseña del contrato. Leer `ApiError.errors` en el repositorio móvil ante un 422, conservar solo los campos reconocidos y sanitizar el mensaje. Indicar a la ruta el primer paso afectado, conservar los valores y enfocar el error. Al recibir el 202 de recuperación, navegar una vez al código con el correo ya enviado. Conservar el aviso genérico y usar acciones compactas alineadas con «Confirmar código». |
| Catálogo y progreso | `apiAnimalRepository`, `useAnimalViewModel`, `useVisitorProgress`, `sharedProgress`, `scanQueue`, rutas de Inicio, Colección y Perfil | Publicar en un estado compartido el resultado de la lectura o revalidación del catálogo público. Las tres rutas derivan total y descubiertos del mismo catálogo y progreso, con correspondencia por ID de especie. Deslizar en Colección fuerza la lectura pública y la de progreso, aprovechando las peticiones en curso. Un descubrimiento confirmado actualiza las especies afectadas y revalida el estado autoritativo de progreso de la sesión. Un fallo de revalidación posterior conserva el resultado del QR confirmado. |
| Fotos, ficha y favoritos | `mappers`, `apiAnimalRepository`, ruta de ficha, Inicio, Búsqueda y `useFavoriteAnimals` | Mapear `feeding`, `longevity`, `size_cm` y `scientific_name` anulable tal como los serializa la API. Usar el `fun_fact` que aparezca en la publicación de esa especie y el mismo orden de fuentes de imagen en lista y ficha. Conservar compatibilidad con los datos guardados en el teléfono mientras se renueva la caché. Comprobar el descubrimiento antes del alta en favoritos, excluir de Inicio las especies bloqueadas y difuminar en Búsqueda las fotos de especies pendientes. |
| Foco y marcadores del mapa | Rutas de ficha, búsqueda y mapa, `apiMapRepository`, ViewModels y componentes del mapa | Diferenciar `speciesId` del `focus` de recinto. Usar `animals[].species_id` y disponibilidad para resolver la especie en un recinto visible. Mantener el SVG canónico estático y presentar los marcadores en una capa dinámica superpuesta que comparta coordenadas, zoom, desplazamiento y colores con el plano. Derivar y reutilizar los marcadores y sus áreas táctiles por conjunto de datos y filtro. Aplicar el mismo filtro a los lugares remotos y alternativos sin duplicar servicios. Evitar calcular puntos del recorrido AR mientras está cerrado. |
| Áreas táctiles | `ProfileScreen` y acciones de «Mis momentos» | Hacer que el `Pressable` sea la fila visible completa y que los elementos decorativos interiores dejen pasar el gesto. Usar el espaciado y el estilo de perfil con 48 unidades lógicas de altura táctil mínima. Revisar filas vecinas, desactivación durante envíos y etiqueta accesible. |
| Eventos | `apiZooRepository` y pruebas de Inicio | Consumir `GET /events` sin `limit` para recibir todos los vigentes. Ordenar por ID numérico descendente y recortar a tres antes de preparar las fotos y guardar el resultado. Tratar la caché anterior como respaldo hasta renovar el primer resultado con el nuevo orden. Conservar la fecha de inicio para mostrarla y dejar que Noticias use su orden de publicación de la API. |
| Ciclo de vida de la cámara | Rutas `scan` y `discover`, `useQrScanViewModel` y `QrScannerScreen` | Montar `CameraView` cuando la ruta tiene foco, la app está activa y el permiso sigue concedido. El modo manual desmonta la vista nativa y conserva el código escrito. Indicar la inicialización hasta `onCameraReady`. `onMountError` o la falta de confirmación en el plazo de inicio habilitan «Reintentar cámara» y la entrada manual. Cada reintento crea una vista nueva, cancela el temporizador anterior y mantiene una sola entrega de QR en curso. |

## Contrato, seguridad y compatibilidad

- Lecturas públicas existentes bajo `/api/v1` mediante `@arca/api-client`: `species.index`, `species.show`, `published-species.index`, `enclosures.index`, `events.index` y `news.index`. `SpeciesResource` entrega la alimentación y el resto de los campos de especie. `PublishedSpeciesResource` controla qué datos opcionales de publicación se incluyen. `EnclosureResource` conserva separados los identificadores del ejemplar, la especie y el recinto. `EventResource` entrega `id` y las fechas de inicio y fin.
- Se mantienen los endpoints de cuenta pública, los límites y los `Form Requests` actuales. Los recursos de colección, progreso, logros, misiones, descubrimientos y favoritos conservan la sesión del visitante y sus respuestas actuales. Se descartan las lecturas de progreso que pertenezcan a una sesión cerrada o reemplazada.
- Se conserva el catálogo en caché para consultas sin red y la cola de escaneos con su idempotencia actual. Una actualización fallida deja visible la última información recuperada. La cámara y el modo manual mantienen los permisos actuales, sin guardar imágenes, códigos en logs ni contraseñas fuera de memoria.
- El consumo de los contratos existentes por el cliente móvil no requiere DBR. La consulta de solo lectura de `arca_pruebas` y su fallo de red están documentados en la spec. Se contrastaron los campos publicados con los Resources de Laravel, migraciones y DBR versionadas. Queda pendiente reiterar la comprobación del esquema vivo cuando la conexión de desarrollo esté disponible.

## Pruebas y secuencia de trabajo

| Orden | Criterios | Pruebas automatizadas previstas en `apps/mobile/__tests__/` |
|---|---|---|
| 1. Cuenta | CA-01 y CA-07 | En `auth/account-recovery.test.tsx` y `auth/http-auth-repository.test.ts`, verificar que contraseña, confirmar, apodo y correo detengan el paso correspondiente, que un 422 con `errors.password` vuelva al paso de acceso, y que el 202 de recuperación abra una vez la siguiente pantalla. Probar fallo de envío y contraseña nueva inválida. |
| 2. Catálogo, progreso y favoritos | CA-02, CA-03 y CA-04 | En `progress/collection.test.tsx`, `progress/profile.test.tsx` y `home-route.test.tsx`, verificar que una revalidación agregue y quite especies en las tres rutas sin perder la copia anterior si falla. En `progress/scan-queue.test.tsx`, comprobar descubrimiento inmediato y sincronizado, incluido un fallo de lectura posterior a un QR confirmado. En `favorites.test.tsx`, comprobar el aviso, ausencia de PUT para un favorito nuevo bloqueado y exclusión de favoritos antiguos bloqueados de Inicio. En `apiAnimalRepository.test.ts`, usar respuestas con los campos reales y comparar foto y datos en lista y detalle. |
| 3. Mapa | CA-05 y CA-09 | En `mapScreen.test.tsx`, `mapViewModel.test.ts` y `mapAccessibility.test.tsx`, distinguir IDs de especie y recinto, probar el caso sin recinto, confirmar cada filtro con puntos locales y remotos y demostrar que el elemento del plano conserva su SVG al alternar filtros y seleccionar marcadores. Probar que los controles mantienen su función y que el cambio de filtro no llama al repositorio. |
| 4. Acciones de perfil | CA-06 | En `visitor-memories.test.tsx` y `progress/profile.test.tsx`, comprobar que «Mis momentos» es una sola acción accesible y que la fila visible y pulsable tiene el tamaño acordado. Verificar una navegación por activación. |
| 5. Cartelera | CA-08 | En `apiZooRepository.test.ts` y `homeNewsEvents.test.tsx`, simular cuatro o más eventos cuyo orden de alta difiera del orden de inicio. Comprobar el más reciente al abrir, el despliegue hasta tres y la actualización con un evento nuevo, conservando Noticias y el detalle. |
| 6. Cámara | CA-10 | En `qr/` simular foco y segundo plano, un arranque correcto, cambio manual, error nativo y falta de `onCameraReady`. Comprobar que se desmonta la vista en ambos accesos, se monta al reintentar y queda disponible el modo manual. |
| 7. Verificación | CA-01 a CA-10 | Ejecutar la suite móvil, la comprobación de tipos y los scripts disponibles. Cuando haya un Android conectado, repetir «Todos» → «Animales» → «Servicios», verificar bordes e iconos de la fila «Mis momentos» y abrir Escanear, cambiar de pestaña, volver del segundo plano y abrir Descubrir desde una ficha. Registrar anchos de área táctil y respuesta del filtro en el entorno probado. |

## Constitution Check

| Principio | Revisión del diseño |
|---|---|
| I. Stack mínimo y portable | React Native, Expo, SVG y almacenamiento existentes. MySQL conserva configuración por `.env`. |
| II. La spec manda | La spec `mobile-019` está aprobada. La aprobación técnica de este plan y el checklist de implementación preceden a los cambios de código. |
| III. Lógica separada de la interfaz | Las vistas renderizan y disparan acciones. Los ViewModels coordinan estado y los repositorios consumen `@arca/api-client`. La API calcula los descubrimientos, puntos y logros. |
| IV. Un test por criterio | CA-01 a CA-10 tienen cobertura mapeada. Las pruebas nativas adicionales comprueban la interacción del mapa y de la cámara. |
| V. Una sola fuente de verdad para los datos | Laravel conserva autoridad sobre datos y permisos. La app mantiene una copia del catálogo público y del progreso de la sesión y acepta solo las respuestas vigentes para esa sesión. |
| VI. Código en inglés, personas en español | Identificadores en inglés. Textos, errores accesibles y documentación en español. |

## Revisión de cierre

- Reutilizar `Button` con ancho según el texto y altura mínima de 48 unidades lógicas. Usar una única tarjeta pulsable en cada registro de Momentos y comprobar su etiqueta y navegación en `memory-routes.test.tsx`.
- Compartir la lectura del detalle en `usePublicContentDetail`. Descartar resultados al cambiar de identificador, reintentar la lectura fallida y entregar al detalle del evento la revalidación del repositorio. Las pruebas de cartelera y exploración cubren el fallo, el reintento, la revalidación y la visibilidad de la foto.
- Limitar al visitante activo los resultados de Momentos. En la cola QR, quitar los registros locales inválidos durante la lectura y borrar la cola al cerrar sesión. Verificar reintentos, cambio de cuenta y respuestas tardías en las rutas y servicios.
- Mantener las suscripciones GPS y brújula ligadas a la solicitud vigente. Validar altas y bajas de observadores en `navigationSensors.coverage.test.tsx`. Usar los servicios fijos cuando el mapa no tiene recintos reales ni caché y ocultar datos opcionales que la API no envía.
- Repetir la cobertura habitual de Jest y medir también el código de pantallas y rutas como parte de la cobertura extendida. Conservar las reglas de CI de `mobile-011`.

## Riesgos y aprobación

- El mapa completo pesa aproximadamente 33 KB de XML y actualmente cambia cada vez que cambian sus marcadores. Separar el plano de estos elimina ese trabajo por cambio de filtro. La duración real de la pausa sigue pendiente de medir en Android.
- El indicador de cámara depende de las señales del SDK. Un fallo que ocurra después de que el SDK declare la cámara lista puede no emitir error, por lo que el reintento debe seguir disponible desde la vista previa.
- El orden por ID aproxima el alta de los eventos; una importación o reactivación puede conservar IDs anteriores. La lectura completa de eventos vigentes evita recortar por fecha de inicio antes de ordenar en el móvil.
- Aprobación funcional, aprobación técnica del diseño y autorización de la secuencia registradas el 3 de diciembre de 2026.


## Seguimiento del rendimiento de Mapa

La enmienda de carga inicial y respuesta de filtros continúa en el [plan de mobile-007](007-map-location.md) y conserva la relación con CA-09 de este corte.
