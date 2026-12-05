# Tareas · 002 · mobile-ui-base-visitor-journey

- Estado del checklist: Completado; T-56 queda como fuera de alcance de esta entrega (revisión manual en dispositivo).
- Solicitada: 2026-10-09
- Aprobada: 2026-10-09
- Spec: `apps/mobile/specs/002-mobile-ui-base-visitor-journey.md`
- Plan: `apps/mobile/plan/002-mobile-ui-base-visitor-journey.md`

## Implementación

### Fase 1: Infraestructura Base y Tokens
- [x] **T-01** (CA-07): Implementar adaptador de tema en `src/theme/tokens.ts` y `src/theme/index.ts` consumiendo `@arca/tokens`.
- [x] **T-02** (CA-07): Crear `test-ca-07` para verificar que los componentes consumen colores desde el adaptador y no mediante hardcoding.
- [x] **T-03** (RN-01): Definir modelos de dominio en `src/models/*.ts` (Animal, User, Mission, Reward, Event).
- [x] **T-04** (RN-01): Implementar mocks de datos en `src/mocks/*.ts` basados en la referencia visual.
- [x] **T-05** (CA-01): Crear repositorios base en `src/repositories/*.ts` que expongan los mocks mediante interfaces desacopladas.

### Fase 2: Componentes y Navegación
- [x] **T-06** (CA-06): Implementar kit de UI base en `src/components/ui/` (AppText, Button, Card, Chip, ProgressBar, SearchBar, ScreenContainer, etc.).
- [x] **T-07** (CA-06): Implementar `test-ca-06-auto` (Snapshots) para los componentes de `src/components/ui/`.
- [x] **T-08** (CA-02, CA-03): Configurar `app/(tabs)/_layout.tsx` y componente `AppTabBar` con soporte para resaltar pestaña activa en rutas secundarias.
- [x] **T-09** (CA-02): Crear `test-ca-02` para verificar la navegación entre las 5 pestañas principales.
- [x] **T-10** (CA-03): Crear `test-ca-03` para validar la pestaña activa en rutas como `/search`, `/game` y `/tour-3d`.

### Fase 3: Pantallas de Exploración (Core)
- [x] **T-11** (CA-01, CA-08): Implementar `AnimalViewModel` y `AnimalRepository` incluyendo la lógica de filtrado/búsqueda basada en mocks.
- [x] **T-12** (CA-04, CA-08): Implementar pantalla `HomeScreen` y su respectivo ViewModel.
- [x] **T-13** (CA-04, CA-08): Implementar pantalla `SearchScreen` y su respectivo ViewModel.
- [x] **T-14** (CA-04, CA-08): Implementar pantalla `AnimalDetailScreen` y su respectivo ViewModel, manejando el estado de descubrimiento y el caso "No encontrado" para IDs inexistentes.
- [x] **T-15** (CA-04): Crear `test-ca-04` verificando la navegación, la prop `isDiscovered` y la vista de "No encontrado".

### Fase 4: Pantallas de Soporte y Gamificación
- [x] **T-16** (CA-01, CA-08): Implementar `UserViewModel` y `UserRepository` para gestión de perfil y colección.
- [x] **T-17** (CA-08): Implementar pantalla `CollectionScreen` y su ViewModel.
- [x] **T-18** (CA-08): Implementar pantalla `GameScreen` y su ViewModel (acceso desde Home).
- [x] **T-19** (CA-08): Implementar pantalla `ProfileScreen` y su ViewModel.
- [x] **T-20** (CA-08): Crear tests unitarios para `UserViewModel` y `UserRepository` (`test-ca-08`).

### Fase 5: Flujo de QR y Tour 3D
- [x] **T-21** (CA-01, CA-08): Implementar `QrViewModel` y `QrRepository` para gestionar los estados de escaneo simulado.
- [x] **T-22** (CA-05, CA-08): Implementar pantalla `QrScannerScreen` y su ViewModel con botones de simulación.
- [x] **T-23** (CA-05, CA-08): Implementar pantallas de resultado con sus rutas: `QrResultScreen` (`/qr-result`), `QrInvalidScreen` (`/qr-invalid`) y `QrAlreadyDiscoveredScreen` (`/qr-already-discovered`).
- [x] **T-24** (CA-05): Crear `test-ca-05` verificando que los botones de prototipo naveguen a los tres estados de resultado y sus rutas correspondientes.
- [x] **T-25** (CA-08): Implementar pantalla `Tour3DScreen` (placeholder visual) y su ViewModel (acceso desde Mapa).
- [x] **T-26** (CA-08): Implementar pantalla `MapScreen` y su ViewModel, integrando la opción de acceso a Tour 3D.

### Fase 6: Verificación Final y Calidad
- [x] **T-27** (CA-01): Ejecutar `test-ca-01` (script de análisis de imports) para asegurar cumplimiento de MVVM.
- [x] **T-28** (CA-06): Validación manual de pantallas y flujos aprobados confirmada por el equipo en Android con Expo Go (SafeAreas, scroll, carruseles, navegación y legibilidad).
- [x] **T-29** (CA-08, CA-09, CA-10): Verificación automatizada tras T-42: 10 suites, 56 tests y 1 snapshot aprobados; cobertura al 100% en statements, branches, functions y lines; `npx tsc --noEmit`, `npx expo install --check` y `npx expo export --platform android` completados.
- [x] **T-30**: Actualizar documentación técnica local y enlazar spec, plan y tasks en la guía de entrega.
- [x] **T-31**: PR de entrega aprobado e integrado vía DevOps / rama principal. Spec, plan y tasks referenciados en la spec 002 (sección Revisión) y en `docs/002-mobile-ui-visitor-journey.md`.
- [x] **T-32** (CA-06): Corregir el desplazamiento vertical/horizontal en Búsqueda y añadir retorno visible a Home; corregir contraste y distribución en Colección, Perfil y Detalle de Animal.
- [x] **T-33** (CA-09): Agregar detalles visuales de eventos y misiones con datos mock y navegación desde Home/Game.
- [x] **T-34** (CA-09): Permitir seleccionar un animal desde Búsqueda iniciada en Mapa/Tour y establecerlo como destino visual del Tour 3D; sustituir nombres de iconos mostrados como texto por símbolos reales multiplataforma sin agregar dependencias al workspace.
- [x] **T-35** (CA-10): Separar la promoción visual de Aventura en el Zoo de la noticia de Home, conservando ambas tarjetas con propósito claro.
- [x] **T-36** (CA-10): Implementar lista y detalle mock de logros, iconos, filtro obtenidos/pendientes, orden por nombre/fecha y accesos desde Game y Perfil con regreso contextual.
- [x] **T-37** (CA-10): Habilitar vista previa de animales por descubrir desde Colección, difuminar imagen, ocultar datos reservados y enlazar CTA con el escáner QR.
- [x] **T-38** (CA-10): Eliminar FlatList anidada dentro del scroll de Aventura y preservar el origen Game/Perfil al regresar desde lista y detalle de logros o misión.
- [x] **T-39** (CA-10): Evitar la lista virtualizada anidada en Logros y usar el historial de navegación para el gesto de regreso de Android.
- [x] **T-40** (CA-06): Unificar las acciones de regreso de pantallas secundarias en un botón reutilizable de flecha con etiqueta accesible contextual.
- [x] **T-41** (CA-06): Ocultar el control de favorito sin persistencia; posponer favoritos compartidos y su filtro en Colección a la siguiente etapa. CA-16 (T-59) muestra después el corazón con marca local. Siguen pospuestos el favorito de cuenta y el filtro de Colección.
- [x] **T-42** (CA-06): Alinear a la izquierda los botones de regreso de detalle de logro y Aventura en el Zoo; añadir regreso contextual a Game.
- [x] **T-43**: Documentar instalación y arquitectura local, sincronizar el estado ADR 0004, retirar la ruta móvil duplicada fuera de su app y excluir artefactos generados.

### Enmienda CA-07: Paleta institucional móvil
- [x] **T-44** (CA-07, RN-09): Alinear las exportaciones de `packages/tokens/index.ts` con los defaults institucionales definidos en `docs/04-sistema-de-diseno.md`, conservar aliases neutrales, cambiar `danger` al token semántico compartido y ajustar los usos visuales de tokens de marca en `apps/mobile/src/components/` y `apps/mobile/src/screens/`. Mantener sin cambios `placeholderTint` de los mocks por especie y mejorar el contraste de su etiqueta.
- [x] **T-45** (CA-07, RN-09): Ampliar `apps/mobile/__tests__/theme.test.ts` con `test-ca-07` para valores institucionales exactos, adaptador móvil, retiro de los colores de marca verde/amarilla, valor compartido `danger`, contraste WCAG AA ≥ 4.5:1 en combinaciones de texto/superficie y conservación de tintes ilustrativos de especie.
- [x] **T-46** (CA-07, RN-09): Actualizar `packages/tokens/README.md`, `apps/mobile/README.md` y `apps/mobile/docs/002-mobile-ui-visitor-journey.md` para documentar la fuente institucional, el uso de tokens móviles, el color semántico de error y la excepción de los tintes mock por especie.
- [x] **T-47** (CA-07): Ejecutar las pruebas focalizadas y suite de Mobile, TypeScript, compatibilidad Expo, exportación Android y revisiones estáticas; registrar resultados. No hubo dispositivo/emulador Android disponible para repetir la validación visual manual.

### Enmienda: Acceso y ajustes visuales
- [x] **T-48** (CA-11, CA-12, RN-10): Agregar Login, registro y la advertencia de que la cuenta de demostración no se restaura al eliminar la aplicación. La app abre en Login; invitado e inicio de sesión entran al inicio solo en memoria.
- [x] **T-49** (CA-13, RN-11): Agregar olvido de contraseña con aviso genérico y restablecimiento con código de 6 dígitos, nueva contraseña y confirmación, sin enviar correo.
- [x] **T-50** (CA-14, CA-15, RN-12, RN-13): Agregar Ajustes desde Perfil, interruptores solo de pantalla, y las pantallas Mi cuenta, Privacidad, Ayuda y Acerca de. Privacidad explica datos, finalidad, protección y derechos como texto de demostración.
- [x] **T-51** (CA-11 a CA-15): Cubrir los criterios con `test-ca-11` a `test-ca-15`, conservar la pestaña Perfil en esas rutas y actualizar spec, plan, tasks y la guía `docs/002-mobile-ui-visitor-journey.md`. Verificación tras T-52: 11 suites, 70 tests y 1 snapshot aprobados; `npx tsc --noEmit` sin errores. No se repitió la validación visual en un dispositivo Android.
- [x] **T-52** (CA-14): Retirar Idioma y Sonidos y efectos de Ajustes, de su ruta y de la documentación. Decisión del equipo.
- [x] **T-53** (CA-11, CA-14): Ajustar Perfil al título con botón circular de ajustes, y el inicio de sesión al panel de marca, el separador «o» y el acceso de invitado en texto.
- [x] **T-54** (CA-14): Enmienda. Retirar el interruptor de modo oscuro. Ajustes conserva notificaciones y ubicación. La app permanece en modo claro.

### Enmienda: atrás en pestañas y teclado
- [x] **T-55** (CA-02, CA-06): `backBehavior="none"` en `(tabs)`. El historial propio de rutas secundarias hace que Volver y el gesto de Android regresen a la pantalla que las abrió (Ajustes → Perfil) sin deshacer pestañas principales. `ScreenContainer` ajusta el teclado y `app.json` usa `softwareKeyboardLayoutMode: resize`. Pruebas `test-ca-02-tabs-back` y `test-ca-06-keyboard-insets`.
- [x] **T-56** (CA-06): Verificación manual en dispositivo o emulador Android. Checklist: (1) con el teclado abierto, el campo de contraseña de login, registro, olvido, restablecer, cambiar contraseña y borrar cuenta sigue visible; (2) Perfil → Colección → Mapa y el gesto atrás no recorre esas pestañas al revés; (3) desde Ajustes, atrás vuelve a Perfil, y desde Editar cuenta, atrás vuelve a Ajustes. — Fuera de alcance de esta entrega: revisión manual en dispositivo; no hay dispositivo Android conectado en la sesión que la registró. La evidencia automática está en T-55.
- [x] **T-57** (CA-02, CA-06): Enmienda UX. El círculo de la pestaña se desliza y en Escanear es dorado y mayor. El animal descubierto abre el mapa con un icono de ubicación. «Buscar animales» es un enlace. El título de cada pantalla usa el tamaño de «Mi Colección» y, mientras carga, permanece fijo con el indicador centrado debajo.
- [x] **T-58** (CA-10): La pestaña de misiones no muestra logros. «Escanear QR para descubrir» abre `/discover` y el atrás de la ficha no vuelve a esa pantalla.
  - Verificación: `navigation`, `tab-back`, `homeNewsEvents`, `scan-queue` y `exploration` en verde.
- [x] **T-59** (CA-16): El corazón de la ficha guarda el favorito en el teléfono. El inicio se titula «Animales favoritos» y lista solo esas marcas.
  - Verificación: `favorites`, `home-route`, `navigation` y `exploration` en verde. `tsc --noEmit` en verde.
- [x] **T-60** (CA-16): Al marcar, el corazón se llena y queda relleno; al quitar, vuelve al contorno.
  - Verificación: `exploration` cubre el anuncio de marcado y de no marcado. El movimiento del relleno no se grabó en un dispositivo.

## Enmienda de arranque · 2026-11-24

Alcance y plan aprobados por la persona solicitante. Implementación autorizada en la conversación del 2026-11-24.

- [x] **T-61** (CA-17) Presentar Inicio mientras aún carga y cubrir la vista con Jest. Verificación automatizada en `homeNewsEvents.test.tsx`.
- [ ] **T-62** (CA-17) Verificar en un teléfono Android el arranque en frío con y sin sesión.


## Enmienda · Acciones compactas

- [x] mobile-019 CA-06. Implementar el centrado y comprobar área táctil en Jest. Evidencia del 4 de diciembre de 2026: 595 pruebas móviles y TypeScript aprobados.
- [ ] mobile-019 CA-06. Revisar visualmente el centrado en Android.

## Enmienda · León en los indicadores de carga

- [x] CA-18 y RN-14. Incorporar el indicador compartido en las esperas, probar la animación y la reducción de movimiento en Jest y verificar que Inicio y Colección usan el círculo nativo al deslizar para actualizar.
- [ ] CA-18. Revisar visualmente el ciclo, los tamaños y el gesto de actualización en Android.

Jest aprobó 619 pruebas en 80 suites, con 93,14 % de sentencias, 88,04 % de ramas, 90,95 % de funciones y 93,98 % de líneas en la cobertura extendida. TypeScript y `git diff --check` pasaron.

Tras restaurar el indicador nativo al deslizar, pasaron 620 pruebas en 80 suites, TypeScript y `git diff --check`.
