# 019 · Correcciones de la app tras la presentación

- App dueña: `mobile`
- Apps/paquetes afectados: `apps/mobile`
- Estado: En progreso
- Solicitante: persona que reportó los hallazgos de la presentación
- Aprobación funcional: persona solicitante, 2026-12-03

## Problema y objetivos

La validación tardía hace que el registro muestre errores en el paso de avatar. Inicio, Colección y Perfil pueden conservar un catálogo anterior aunque el progreso se renueve. También se reportaron inconsistencias en las fotos y favoritos, el foco del mapa, el área táctil de «Mis momentos», la recuperación de contraseña y el orden de los eventos. En el escáner, la cámara a veces queda negra hasta cambiar a la entrada manual y volver.

Esta corrección reúne los cambios de comportamiento de [mobile-003](003-api-read-integration.md), [mobile-004](004-visitor-account.md), [mobile-005](005-visitor-progress.md), [mobile-006](006-qr-scan.md), [mobile-007](007-map-location.md), [mobile-010](010-visitor-memory-requests.md) y [mobile-014](014-visitor-favorite-species.md).

## Actores y permisos

Quien aún no tiene una sesión puede registrarse, solicitar la recuperación y consultar el catálogo público, el mapa y los eventos. La colección personal, los favoritos y «Mis momentos» conservan el requisito de sesión. El descubrimiento continúa a cargo de la API, a través del escaneo de un recinto.

## Criterios de aceptación

- **CA-01 (registro).** «Siguiente» valida los campos del paso actual. Si el nombre, el apodo o el correo incumplen el formato o longitud aplicables, se conserva «Tus datos» y se muestra el error junto al campo. Si la contraseña tiene menos de ocho caracteres, carece de letras o números, o no coincide con la confirmación, se conserva «Tu acceso» y se indica qué corregir antes de pasar a «Tu avatar». Mayoría de edad y aviso se validan en «Tu acceso». Si el servidor devuelve un error de un campo anterior, se regresa a su paso sin perder lo ya completado.
- **CA-02 (colección y contadores).** Dadas altas, bajas o cambios de visibilidad en el catálogo público, al deslizar hacia abajo en Colección se actualizan su lista y su barra. Inicio, Colección y Perfil muestran el mismo total del catálogo visible y reflejan los escaneos confirmados por la API, tanto inmediatos como sincronizados al volver la conexión. El numerador solo incluye especies descubiertas que figuran en ese catálogo. El conteo representa especies, de modo que un ejemplar adicional de una especie visible conserva el total. Si falla una actualización, la app conserva los últimos datos disponibles y permite reintentar.
- **CA-03 (favoritos).** Si se toca el corazón de una especie bloqueada, se muestra «Desbloquea este animal para agregarlo a favoritos.» y la app no envía el alta. Si una cuenta ya tenía favoritos bloqueados, se excluyen de la sección de Inicio mientras sigan bloqueados. Una especie descubierta se puede agregar y quitar según la respuesta de la API. Las tarjetas de especies bloqueadas conservan la foto difuminada en Colección, Búsqueda y la ficha cuando está disponible.
- **CA-04 (fotos y datos de la ficha).** Cuando las respuestas públicas traen una foto usable de la especie, la tarjeta de Colección y la ficha usan la misma imagen, incluido el respaldo de la publicación pública. Si la API cambia la foto, refrescar el catálogo permite ver la nueva. La pantalla descubierta lee los nombres y tipos reales del contrato público, incluida la alimentación con `feeding`, el tamaño con `size_cm`, la longevidad con `longevity` y el dato curioso publicado cuando venga informado. La falta de un dato o imagen muestra el estado correspondiente sin inventar contenido. La ficha bloqueada conserva su vista previa.
- **CA-05 (mapa desde la ficha y la búsqueda).** Si se abre «Ver en mapa» desde una ficha descubierta o se selecciona una especie en la búsqueda iniciada desde Mapa, se resalta un recinto visible que contiene dicha especie. La correspondencia usa el identificador de especie, incluso cuando difiere del identificador del recinto. Si el mapa no tiene un recinto visible para la especie, se informa y se mantiene navegable.
- **CA-06 (áreas táctiles).** «Mis momentos» usa el diseño compacto de las acciones del perfil. Tocar el icono, texto, espacio interior o chevrón abre una sola vez la pantalla correspondiente. Las acciones compactas conservan un área táctil mínima de 48 unidades lógicas. En Android se revisan también las áreas visibles de filas y controles adyacentes de los flujos reportados. Se comprueban las acciones con lector de pantalla y durante peticiones en curso.
- **CA-07 (recuperación).** Cuando «Enviar código» recibe una respuesta exitosa, se abre directamente la pantalla para el código de seis dígitos y la nueva contraseña. El aviso sigue siendo genérico y las acciones mantienen la apariencia compacta de «Confirmar código». Si falla el envío, el correo permanece editable y se muestra el error en la pantalla actual. Si la nueva contraseña no cumple longitud, letras, números o confirmación, se indica antes del envío final.
- **CA-08 (eventos en Inicio).** De los eventos vigentes que devuelve la API, se muestran hasta tres por alta reciente, con el `id` más alto como aproximación al alta más reciente. El más reciente queda a la vista desde que abre Inicio y «Ver más» muestra los otros dos si existen. Un cuarto evento dado de alta después aparece primero al actualizar, aunque su fecha de inicio sea posterior.
- **CA-09 (filtro del mapa).** Dado el mapa ya cargado en «Todos», al tocar «Animales» se marca el filtro de inmediato y quedan solo los recintos, con el plano disponible para moverlo, hacer zoom o tocar otro filtro. «Servicios» deja solo servicios y accesos. Se comprueba en Android o Expo que el cambio elimina el bloqueo reportado de 5 a 10 segundos. Cambiar de filtro usa los datos ya cargados.
- **CA-10 (vista previa del escáner).** Al regresar al escáner desde otra pantalla, desde el segundo plano o desde «Escribir el código», la vista previa vuelve a abrirse con permiso de cámara. Si la cámara no se inicia o falla al abrirse, la app muestra un aviso y permite reintentar desde el escáner o seguir con la entrada manual. Se cubren tanto la pestaña Escanear como el acceso desde una ficha bloqueada.

## Reglas de negocio

- **RN-01.** El total presenta especies publicadas que tienen al menos un ejemplar disponible para visitas según las respuestas públicas. Los descubrimientos, logros y misiones se toman de la API.
- **RN-02.** La cuenta sigue siendo la fuente de favoritos. La app impide nuevas altas desde fichas bloqueadas y oculta favoritos antiguos bloqueados de Inicio.
- **RN-03.** Los eventos visibles cumplen la vigencia de la API. El orden solicitado se aplica en Inicio y la fecha del evento conserva su significado en la tarjeta y en el detalle.

## Revisión de cierre · 4 de diciembre de 2026

- Las acciones de contexto de Momentos, escaneo, perfil, cuenta y recorrido usan botones compactos con altura táctil mínima de 48 unidades lógicas. En «Mis momentos», toda la tarjeta abre su detalle o su corrección y se anuncia como una sola acción (CA-06, `mobile-010` CA-16).
- Ante una lectura fallida, las fichas de especie, noticia y evento permiten reintentar. El resultado de una ruta anterior no reemplaza el de la que ya está abierta. Si el servidor actualiza un evento que se abrió desde caché, el cambio aparece en la ficha durante esa visita. La imagen ampliada se cierra si se vuelve a bloquear la especie (CA-03, CA-04, `mobile-003` CA-09).
- Se valida la contraseña nueva antes de enviarla también desde Ajustes. Reintentar un QR pendiente envía la cola y presenta el resultado confirmado. Al salir de la cuenta se limpian sus momentos y escaneos pendientes y la baja de avisos no impide el cierre local (`mobile-004` CA-09, `mobile-005` CA-04 y CA-05, `mobile-010` CA-06, `mobile-013` CA-07).
- El mapa cierra las suscripciones de ubicación que llegan tarde y limpia sus observadores al repetir una solicitud. Conserva los recintos reales en caché y, sin caché ni red en producción, muestra los servicios fijos. El recinto muestra solo los campos disponibles de sus ejemplares, con curiosidades tomadas de `fun_fact` (`mobile-007` CA-22 y CA-23, `mobile-018` CA-07 y RN-01).
- La revisión de cobertura mide además rutas, pantallas, componentes y utilidades, con la meta global de superar 85 % en cada una de las cuatro métricas.

## Datos y verificación del estado actual

Se reutilizan los contratos HTTP públicos de especies, publicaciones, recintos y eventos, así como los contratos autenticados de cuenta, colección, progreso y favoritos. La propuesta se limita al cliente móvil, sin cambios de esquema, creación de DBR, dependencias nuevas ni escrituras adicionales en cuentas existentes.

El 3 de diciembre de 2026 se intentó consultar `arca_pruebas` en solo lectura con `php artisan migrate:status --database=mysql`. La conexión remota falló en dos intentos, incluido el intento fuera del sandbox. El fallo impidió ejecutar `php artisan db:table` contra el esquema vivo. El contraste documental se hizo con el [diccionario de datos](../../../docs/database/diccionario-datos.md), las migraciones versionadas y las DBR de [progreso](../../../docs/database/requests/DBR-004-visitor-progress.md), [favoritos](../../../docs/database/requests/DBR-018-visitor-favorite-species.md) y [publicación de especies](../../../docs/database/requests/DBR-013-species-requests.md). La verificación del esquema vivo queda pendiente.

La ficha consulta `GET /species/{id}`. El recurso devuelve, entre otros, `common_name`, `scientific_name`, `zone_name`, `size_cm`, `longevity` y `feeding`. La app actualmente busca `diet` o `diet_description`, por lo que puede omitir la alimentación. `GET /published-species` entrega `fun_fact` cuando está entre los campos publicados de la especie.

El logro «¿Ratatoskr?!» y su misión tienen la regla `species_keyword` con `rule_param = ardilla` en los datos versionados. La API compara palabras completas de los nombres comunes de las especies descubiertas. «Ardillón», «Ardillo» y «Ardillos» no cuentan con esa regla. La configuración de la instancia viva queda sin confirmar. Una modificación del logro o su misión requiere una decisión del responsable de backend y queda fuera de este alcance móvil.

## Flujos, errores y riesgos

- Se observaron lecturas independientes del catálogo en las tres pantallas y una caché que se renueva en segundo plano sin entregar la lista nueva a todos sus consumidores. Esto explica que el total visible pueda quedar obsoleto. La cifra concreta de 11 no está fijada en el código de esos contadores.
- Un fallo al volver a leer el progreso después de confirmar un QR puede presentarse como fallo del escaneo. Se incluye en CA-02 conservar el resultado confirmado mientras se reintenta actualizar el progreso.
- La ficha envía `animalId`, pero Mapa solo consume `focus` y lo compara con identificadores de recintos. La búsqueda desde el mapa envía a `focus` el identificador de especie. Ambos casos quedan en CA-05.
- Al cambiar el filtro, el mapa vuelve a insertar los marcadores en el XML del plano completo, recalcula las áreas táctiles y recalcula puntos del recorrido. Además, añade los lugares (`zooPlaces`) a todos los filtros. El bloqueo reportado tras cambiar de «Todos» a «Animales» y la respuesta en los bordes de «Mis momentos» quedan por reproducir en Android. Los 494 tests y la revisión de tipos de la versión anterior a los cambios pasan.
- Escanear y Descubrir comparten la pantalla del escáner. El cambio manual desmonta la cámara. Actualmente la cámara no se desmonta de forma explícita al perder el foco y la pantalla no escucha `onCameraReady` u `onMountError` para presentar un estado de inicio o recuperación.
- La API de eventos entrega el orden de fecha y hora de inicio. Pedir tres y ordenarlos en el teléfono puede perder el último publicado. Si se requiere la fecha exacta de publicación o que una reactivación recupere el primer lugar, se necesita otro alcance para exponer esa fecha.

## Revisión

- Aprobación funcional registrada el 3 de diciembre de 2026, incluido el orden de alta de los eventos. En la misma revisión, la persona solicitante añadió la recuperación de la cámara, precisó el bloqueo al pasar de «Todos» a «Animales» y pidió ajustar los botones de «Mis momentos» al diseño compacto.
- Interpretación del alcance móvil: corregir lo que la app lee y muestra de la API actual.
- El código y las pruebas se registran en el [plan](../plan/019-visitor-presentation-fixes.md) y el [checklist](../tasks/019-visitor-presentation-fixes.md). La revisión nativa de las áreas táctiles, del rendimiento del filtro y de la vista previa de cámara queda pendiente.


## Seguimiento en las features originales

La revisión del 4 de diciembre conserva este corte como registro de las correcciones ya aprobadas y referenciadas. Las enmiendas vigentes se siguen en [mobile-002](002-mobile-ui-base-visitor-journey.md) para acciones compactas, [mobile-003](003-api-read-integration.md) para fichas y tarjetas, [mobile-004](004-visitor-account.md) para acceso y [mobile-007](007-map-location.md) para el rendimiento del mapa.
