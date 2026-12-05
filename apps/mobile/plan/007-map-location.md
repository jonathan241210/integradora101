# Plan técnico · 007 · map-location

- Spec: `apps/mobile/specs/007-map-location.md`
- Estado de spec: Implementada
- Solicitada: 2026-10-22
- Aprobada: 2026-10-22
- Estado del plan: Aprobado
- Responsable técnico: Frontend
- Revisión técnica: pendiente de registro
- ADR de renderizado: `docs/adr/0015-mobile-svg-map-rendering.md` (Aceptado)
- Brief del SVG: `apps/mobile/docs/007-svg-brief.md`
- Borrador visual: `apps/mobile/docs/007-map-v1-draft.svg`

## Resumen

La V1 implementa un mapa 2D esquemático del zoológico con un SVG propio, secciones fijas y marcadores obtenidos de un fixture local. No usa GPS, API, proveedor de mapas ni DBR. El objetivo es que el visitante pueda orientarse, consultar puntos de interés, filtrar y encontrar un destino desde la búsqueda.

El mapa no representa calles ni geografía real. El SVG es el fondo; los puntos se superponen como datos.

## Arquitectura

```mermaid
flowchart TD
    Route[app/(tabs)/map.tsx] --> Screen[MapScreen]
    Screen --> VM[useMapViewModel]
    VM --> Repo[MapRepository]
    Repo --> Fixture[MOCK_MAP_PLACES]
    Screen --> SVG[ZooMapSvg]
    Screen --> Marker[MapMarker]
    Screen --> Detail[MapPlaceCard]
    Search[app/(tabs)/search.tsx] -->|focus=placeId| Route
```

- `MapScreen` es una vista de presentación; no importa repositorios ni mocks.
- `useMapViewModel` concentra carga, filtros, selección, error y reintento.
- `MapRepository` abstrae la fuente; en V1 devuelve el fixture y en V1.1 podrá devolver la API.
- `ZooMapSvg` contiene solo el fondo y las secciones.
- `MapMarker` y `MapPlaceCard` son componentes de presentación.

## Cambios por área

| Área | Archivos previstos | Propósito |
|---|---|---|
| Modelos | `apps/mobile/src/models/index.ts` | Sustituir `MapLocation` por `MapPlace`/`MapSection`; posiciones `mapX`/`mapY`; filtros tipados. |
| Fixture | `apps/mobile/src/mocks/zoo.ts` | Crear 8–10 puntos de prueba visibles y secciones; retirar la ruta simulada del mapa. |
| Repositorio | `apps/mobile/src/repositories/index.ts` | Cambiar `MapRepository` a `getPlaces()`; devolver fixture; conservar la interfaz para V1.1. |
| ViewModel | `apps/mobile/src/viewmodels/useMapViewModel.ts` | Exponer `places`, `filteredPlaces`, `selectedPlace`, `isLoading`, `error`, `retry`, `selectPlace`, `setFilter` y `focusPlace`. |
| SVG | `apps/mobile/src/components/map/ZooMapSvg.tsx` | Renderizar el plano esquemático, secciones y resaltado con `react-native-svg`. |
| Marcadores | `apps/mobile/src/components/map/MapMarker.tsx` | Pin accesible posicionado con `mapX`/`mapY`. |
| Detalle | `apps/mobile/src/components/map/MapPlaceCard.tsx` | Tarjeta inferior con nombre, tipo, sección y descripción. |
| Pantalla | `apps/mobile/src/screens/MapScreen.tsx` | Integrar SVG, marcadores, filtros, detalle, estados y búsqueda. |
| Ruta del mapa | `apps/mobile/src/app/(tabs)/map.tsx` | Leer `focus` de la URL y conectar el ViewModel. |
| Búsqueda | `apps/mobile/src/app/(tabs)/search.tsx` | Si `returnTo=map`, volver al mapa con `focus=<animalId>` en lugar de abrir el 3D. |
| Pruebas | `apps/mobile/__tests__/map*.test.ts(x)` | Cobertura de CA-01 a CA-08. |
| Configuración de pruebas | `apps/mobile/jest.setup.js` | Mock de `react-native-svg` si Jest lo requiere. |
| Documentación | `apps/mobile/docs/003-008-roadmap-y-asignacion.md` | Registrar el estado de 007 y el alcance V1. |

## Contrato de datos V1

```ts
export type MapPlaceKind = 'animal' | 'service' | 'entrance';

export interface MapSection {
  id: string;
  name: string;
  svgZoneId: string;
}

export interface MapPlace {
  id: string;
  name: string;
  kind: MapPlaceKind;
  sectionId: string;
  description?: string;
  mapX: number; // 0..1
  mapY: number; // 0..1
  visible: boolean;
}

export type MapFilter = 'all' | 'animal' | 'service';
```

- `sectionId` coincide con el `id` de la zona del SVG en V1 (`zone-felines`, `zone-birds`, etc.).
- `mapX`/`mapY` son relativos al contenedor del mapa, no píxeles del dispositivo.
- `visible` filtra lo que se muestra; la web del encargado será la fuente en V1.1.
- No se incluyen `latitude`, `longitude` ni `radius` en V1.

## Fixture inicial

Se usarán 8–10 puntos de prueba, por ejemplo:

| id | Nombre | Tipo | Sección | mapX | mapY |
|---|---|---|---|---|---|
| `tiger-habitat` | Hábitat del Tigre | animal | `zone-felines` | 0.23 | 0.25 |
| `bird-aviary` | Aviario | animal | `zone-birds` | 0.77 | 0.25 |
| `penguin-cove` | Cala de Pingüinos | animal | `zone-aquatic` | 0.23 | 0.55 |
| `reptile-house` | Herpetario | animal | `zone-reptiles` | 0.77 | 0.55 |
| `giraffe-area` | Zona de Jirafas | animal | `zone-herbivores` | 0.23 | 0.76 |
| `restrooms` | Baños | service | `zone-services` | 0.77 | 0.76 |
| `food-court` | Comida | service | `zone-services` | 0.70 | 0.82 |
| `main-entrance` | Entrada principal | entrance | `zone-entrance` | 0.50 | 0.90 |

Los valores exactos se ajustan al SVG final. Los IDs de animales pueden coincidir con los del catálogo para que la búsqueda pueda enfocar un punto.

## SVG y marcadores

- `ZooMapSvg` usa `Svg` con `viewBox="0 0 1000 1400"` y `preserveAspectRatio="xMidYMid meet"`.
- Cada sección es una forma cerrada con `id` (`zone-felines`, `zone-birds`, `zone-aquatic`, `zone-reptiles`, `zone-herbivores`, `zone-services`, `zone-entrance`, `zone-plaza`).
- Los colores se toman de `@arca/tokens`; no se fijan colores de marca en el componente.
- La sección enfocada cambia de relleno o borde y recibe un indicador textual/visual, no solo color.
- Los marcadores se renderizan fuera del SVG, en un contenedor con la misma relación de aspecto.
- Cada marcador es un `Pressable` con `accessibilityRole="button"`, `accessibilityLabel` en español y estado seleccionado.
- El SVG no incluye pines, animales, botones ni textos de interfaz.

## Estados de UI

| Estado | Comportamiento |
|---|---|
| `loading` | Indicador de carga mientras el repositorio resuelve. |
| `success` | SVG + marcadores + filtros + búsqueda. |
| `empty` | Sin puntos visibles o filtro sin resultados; mensaje en español y mapa visible. |
| `error` | Error del repositorio; mensaje en español y botón “Reintentar”. |
| `offline` | No aplica una lógica de red en V1; el SVG y el fixture son locales. Si el repositorio falla, se usa `error`. |

No se muestra un estado “sin conexión” artificial porque la V1 no consume red.

## Búsqueda y destino

- El botón “Buscar animales” del mapa abre `/search` con `selectForTour=true` y `returnTo=map`.
- `search.tsx` distingue:
  - `returnTo=map`: al elegir un animal, `router.replace({ pathname: '/map', params: { focus: animal.id } })`.
  - `returnTo=tour-3d`: conserva el flujo actual del recorrido 3D.
- `map.tsx` lee `focus` y llama a `focusPlace(focus)`.
- Si el `focus` no coincide con un punto visible, se muestra un aviso en español y no se resalta nada.
- No se muestran duración, distancia ni pasos de ruta.

## Dependencia y pruebas

- `react-native-svg` está instalado con `npx expo install react-native-svg` (versión `15.15.4`).
- Las dependencias transitivas de Expo se alinearon con `expo/bundledNativeModules.json`: `react-native-worklets@0.10.1` y `react-native-reanimated@4.5.1`, mediante `overrides` en el `package.json` raíz. Esto evita que Expo Go cargue versiones nativas incompatibles.
- `expo@57.0.31` y `expo-router@57.0.29` se actualizaron con `npx expo install --fix`; `npx expo install --check` reporta dependencias al día.
- Jest renderiza `react-native-svg` con `jest-expo`; no fue necesario agregar un mock en `jest.setup.js`.
- No se agrega `expo-location`, `expo-camera` ni SDK de mapas.

## Mapeo de criterios a pruebas

| Criterio | Prueba prevista | Ubicación |
|---|---|---|
| **CA-01** Mapa esquemático | Renderiza SVG, secciones y acceso sin red | `apps/mobile/__tests__/mapScreen.test.tsx` |
| **CA-02** Puntos desde datos | Repositorio devuelve visibles; marcador usa `mapX`/`mapY` | `apps/mobile/__tests__/mapRepository.test.ts` y `mapScreen.test.tsx` |
| **CA-03** Detalle del punto | Tocar marcador abre y cierra detalle accesible | `apps/mobile/__tests__/mapScreen.test.tsx` |
| **CA-04** Filtros | “Todo”, “Animales” y “Servicios”; estado vacío | `apps/mobile/__tests__/mapScreen.test.tsx` |
| **CA-05** Destino desde búsqueda | `focus` resalta sección/marcador; no hay ruta simulada | `apps/mobile/__tests__/mapScreen.test.tsx` |
| **CA-06** Offline y errores | Fixture local; error con reintento; vacío | `apps/mobile/__tests__/mapViewModel.test.ts` |
| **CA-07** MVVM, tokens y accesibilidad | Sin imports de repositorio en vistas; etiquetas y contraste | `apps/mobile/__tests__/mapAccessibility.test.tsx` |
| **CA-08** Pruebas por criterio | La suite nombra CA-01 a CA-08 y pasa | Todos los archivos de mapa |

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| **I. Stack mínimo y portable** | Se agrega `react-native-svg`, dependencia compatible con Expo; requiere ADR 0015 aprobado. No hay servicios propietarios ni claves. |
| **II. La spec manda** | Spec aprobada, plan y tasks con el mismo NNN; no se implementa alcance fuera de V1. |
| **III. Lógica separada de la interfaz** | `MapScreen` solo presenta; `useMapViewModel` orquesta; `MapRepository` entrega datos. Sin `fetch` ni lógica de negocio en componentes. |
| **IV. Un test por criterio** | Tabla CA → prueba; se ejecuta Jest con `--runInBand`. |
| **V. Una sola fuente de verdad** | V1 no modifica la BD ni crea DBR; el fixture es datos de presentación temporal. La API/DBR se abrirán en V1.1. |
| **VI. Código en inglés, personas en español** | IDs, tipos y archivos en inglés; UI, mensajes y docs en español. |

## Riesgos y mitigaciones

- **ADR 0015 aceptado:** `react-native-svg` quedó aprobado e instalado; no se agregan SDK de mapas.
- **Desalineación SVG/marcadores:** usar coordenadas normalizadas y un contenedor con relación de aspecto fija.
- **Mapa ambiguo:** etiquetas legibles, leyenda y resaltado con más de un indicador además del color.
- **Búsqueda sin coincidencia:** mostrar aviso claro; no inventar una ubicación.
- **Pruebas de SVG en Jest:** `jest-expo` renderiza `react-native-svg`; no se requirió mock.
- **Alcance:** no agregar GPS, API, DBR, rutas ni 3D durante la implementación.

## Verificación

- `npx jest --runInBand` en `apps/mobile`: 27 suites y 132 pruebas aprobadas (registro de la V1).
- `npx tsc --noEmit` en `apps/mobile`: sin errores.
- Revisión visual en Expo Go/Android con el SVG final: pendiente.
- `/verify` para las apps tocadas.
- Actualizar `apps/mobile/docs/003-008-roadmap-y-asignacion.md` al cerrar.

## Aprobación

- Plan aprobado funcional y técnicamente.
- ADR 0015 aceptado.
- Implementación V1 ejecutada; la validación visual en Android/Expo Go se registra en `tasks/007-map-location.md` (T-17). La revisión técnica queda pendiente de registro.

---

## Enmienda V2 — GPS, Punto Azul y Detección de Llegada

- Spec: `apps/mobile/specs/007-map-location.md` (enmienda V2, Aprobada)
- Estado del plan: **Aprobado**
- ADR habilitador: `docs/adr/0016-expo-location-gps-blue-dot.md` — Aceptado
- `expo-location ~57.0.22` instalada en `package.json` ✓
- `app.json` con permiso `ACCESS_FINE_LOCATION` y plugin `expo-location` ✓

---

### Diseño de solución (V2)

La V2 añade tres capacidades sobre la arquitectura MVVM existente sin romper ninguna pieza de V1:

1. **`geoTransform`** — utilidad pura que convierte coordenadas GPS reales a coordenadas SVG normalizadas mediante transformación afín de bounding-box.
2. **`useLocationViewModel`** — hook separado del ViewModel del mapa; gestiona el ciclo de vida del permiso GPS, la suscripción a `expo-location` y el estado del punto azul. Se inyecta como dependencia a `MapScreen`.
3. **`UserLocationMarker`** — componente visual que renderiza el punto azul (o el indicador "buscando") sobre el SVG, en la misma capa que `MapMarker`.
4. **Geocerca Haversine en `useMapViewModel`** — al tener un `destinationPlaceId` activo y coordenadas GPS válidas, calcula la distancia y emite el evento `arrived` cuando ≤ 10 m.
5. **`ArrivalBanner`** — componente visual que muestra "¡Llegaste a [recinto]!" y permite cerrarse.

```mermaid
flowchart TD
    Route["app/(tabs)/map.tsx"] --> Screen[MapScreen]
    Screen --> VM[useMapViewModel]
    Screen --> LVM[useLocationViewModel]
    LVM --> EL[expo-location]
    LVM --> GT[geoTransform.ts]
    GT --> ULM[UserLocationMarker]
    VM --> Haversine[haversine.ts]
    Haversine --> Banner[ArrivalBanner]
    VM --> Repo[MapRepository]
    Repo --> Fixture[MOCK_MAP_PLACES]
    Screen --> SVG[ZooMapSvg]
    Screen --> Marker[MapMarker]
    Screen --> Card[MapPlaceCard]
```

---

### Cambios por área

| Área | Archivos nuevos / modificados | Propósito |
|---|---|---|
| Utilidades | `src/utils/geoTransform.ts` (**nuevo**) | Transformación GPS → SVG (función pura, testeable sin GPS) |
| Utilidades | `src/utils/haversine.ts` (**nuevo**) | Distancia en metros entre dos puntos GPS (función pura) |
| Constantes | `src/constants/zoo.ts` (**nuevo**) | `ZOO_BOUNDS`, `ZOO_ENTRANCE_SVG`, `ARRIVAL_RADIUS_METERS = 10` |
| ViewModel | `src/viewmodels/useLocationViewModel.ts` (**nuevo**) | Permiso, suscripción GPS, posición del usuario, estado "buscando" |
| ViewModel | `src/viewmodels/useMapViewModel.ts` (**modificado**) | Añade `destinationPlaceId`, `arrivedAtPlace`, `dismissArrival()` |
| Componentes | `src/components/map/UserLocationMarker.tsx` (**nuevo**) | Punto azul con anillo pulsante de "buscando" |
| Componentes | `src/components/map/ArrivalBanner.tsx` (**nuevo**) | Banner "¡Llegaste a [recinto]!" con botón cerrar |
| Componentes | `src/components/map/index.ts` (**modificado**) | Exporta los dos nuevos componentes |
| Pantalla | `src/screens/MapScreen.tsx` (**modificado**) | Integra `useLocationViewModel`, `UserLocationMarker` y `ArrivalBanner` |
| Tests | `__tests__/geoTransform.test.ts` (**nuevo**) | CA-11: transformación con coords sintéticas |
| Tests | `__tests__/haversine.test.ts` (**nuevo**) | Distancia correcta entre puntos conocidos |
| Tests | `__tests__/mapViewModel.test.ts` (**modificado**) | CA-12: detección de llegada; CA-13: modo degradado |
| Tests | `__tests__/mapScreen.test.tsx` (**modificado**) | CA-08, CA-09, CA-10, CA-13: permiso, punto azul, posición inicial |
| Test support | `test-support/locationMocks.ts` (**nuevo**) | Mock de `expo-location` para Jest |
| Docs | `apps/mobile/docs/007-map-v2-coords.md` (**nuevo**) | Tabla de coordenadas sintéticas y espacio para las reales cuando lleguen |

---

### Contrato y datos

- **Sin API ni DBR.** Los POIs siguen siendo el fixture local. La posición GPS nunca sale del dispositivo.
- **Permiso:** `requestForegroundPermissionsAsync()` de `expo-location`; si el resultado es `'denied'` o `'undetermined'` después de pedir, el mapa carga sin punto azul.
- **Modelo de posición interno (solo memoria):**
  ```ts
  interface UserPosition {
    svgX: number;   // coordenada en el viewBox SVG
    svgY: number;
    lat: number;    // GPS real (para cálculo Haversine)
    lon: number;
    accuracy: number; // metros; < 20 = señal buena
    searching: boolean; // true mientras accuracy >= 20
  }
  ```
- **`ZOO_BOUNDS`** (sintético hasta medición real):
  ```ts
  const ZOO_BOUNDS = {
    latMin: 20.0800, latMax: 20.0850,
    lonMin: -98.7250, lonMax: -98.7190,
  };
  const SVG_WIDTH = 1000;
  const SVG_HEIGHT = 1400;
  const ZOO_ENTRANCE_SVG = { svgX: 500, svgY: 1320 }; // entrada principal (prueba)
  ```
  Estas constantes se actualizan en `zoo.ts` sin tocar ningún otro archivo cuando lleguen los datos reales.

---

### Diseño técnico detallado

#### `geoTransform.ts`
```ts
// Transformación afín bounding-box
export function geoTransform(lat: number, lon: number): { svgX: number; svgY: number }
// Si lat/lon están fuera de ZOO_BOUNDS → devuelve ZOO_ENTRANCE_SVG
```

#### `haversine.ts`
```ts
// Distancia en metros entre dos puntos GPS
export function haversineMeters(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number
```

#### `useLocationViewModel.ts`
```ts
export function useLocationViewModel(): {
  userPosition: UserPosition | null; // null = permiso denegado / no pedido aún
  permissionGranted: boolean;
  requestPermission: () => Promise<void>;
}
```
- Al montar: llama `requestForegroundPermissionsAsync`. Si concedido, abre suscripción con `watchPositionAsync` (accuracy: `BestForNavigation`, distanceInterval: 3 m).
- Al desmontar: cancela la suscripción.
- Si accuracy ≥ 20 m → `searching: true`, posición en `ZOO_ENTRANCE_SVG`.

#### Cambios en `useMapViewModel`
```ts
// Nuevos campos en el return:
destinationPlaceId: string | null;
arrivedAtPlace: MapPlace | null;   // no null cuando distancia ≤ 10 m
setDestination: (id: string | null) => void;
dismissArrival: () => void;
```
- Cuando `destinationPlaceId` y `userPosition` son no-nulos, calcula `haversineMeters` entre la posición del usuario y las coordenadas GPS del POI.
- POIs en el fixture necesitan campos `gpsLat` y `gpsLon` opcionales (sintéticos por ahora).
- Si distancia ≤ `ARRIVAL_RADIUS_METERS` → `arrivedAtPlace = place`, `destinationPlaceId = null`.

#### `UserLocationMarker`
- Círculo azul (`color.brand.primary` o token equivalente) de 16 px.
- Anillo pulsante exterior cuando `searching: true` (Animated.loop).
- Se posiciona con `position: 'absolute'` sobre el SVG usando `svgX`/`svgY` → porcentaje del contenedor (igual que `MapMarker`).

#### `ArrivalBanner`
- Banner en la parte inferior de `MapScreen`.
- Texto: `"¡Llegaste a {place.name}!"`.
- Botón "Cerrar" que llama `dismissArrival()`.
- Solo visible cuando `arrivedAtPlace !== null`.

---

### Seguridad, offline y operación

- Las coordenadas GPS nunca se almacenan (`AsyncStorage`, `SecureStore` ni red).
- El permiso solo se pide una vez por sesión (RN-14). Si denegado, no se vuelve a pedir hasta que el usuario reinicia la app.
- En modo offline: GPS sigue funcionando; solo requiere señal de satélite, no de red.
- `ZOO_BOUNDS` y `ZOO_ENTRANCE_SVG` son constantes en código — fáciles de actualizar sin DBR cuando lleguen las coordenadas reales.

---

### Mapeo de criterios a pruebas

| Criterio | Prueba automatizada | Ubicación |
|---|---|---|
| CA-08 (permiso GPS) | `mapScreen.test.tsx` — mock de `expo-location` retorna `'denied'`; verifica que el mapa carga y no hay punto azul | `__tests__/mapScreen.test.tsx` |
| CA-09 (punto azul) | `mapScreen.test.tsx` — mock retorna posición con accuracy 5 m; verifica `UserLocationMarker` en DOM | `__tests__/mapScreen.test.tsx` |
| CA-10 (posición entrada) | `mapScreen.test.tsx` — mock retorna accuracy 50 m; verifica `testID="location-searching"` | `__tests__/mapScreen.test.tsx` |
| CA-11 (geoTransform) | `geoTransform.test.ts` — esquinas del bounding-box sintético → extremos SVG; fuera de bounds → entrada | `__tests__/geoTransform.test.ts` |
| CA-12 (llegada) | `mapViewModel.test.ts` — posición a 5 m del POI → `arrivedAtPlace` no nulo; a 15 m → nulo | `__tests__/mapViewModel.test.ts` |
| CA-13 (modo degradado) | `mapViewModel.test.ts` — sin posición GPS: CA-01…CA-07 siguen pasando sin errores | `__tests__/mapViewModel.test.ts` |
| Haversine | `haversine.test.ts` — distancia Equateur-Meridiano conocida ≈ 111 km; misma coord → 0 | `__tests__/haversine.test.ts` |

---

### Constitution Check

| Principio | Cumple | Evidencia |
|---|---|---|
| I. Stack mínimo y portable | ✅ | `expo-location` SDK 57, ADR 0016 Aceptado. Sin proveedores externos de mapas. Funciona sin red. |
| II. La spec manda | ✅ | Todos los CA de la enmienda V2 cubiertos. Sin features extra. |
| III. Lógica separada de UI | ✅ | `geoTransform` y `haversine` son funciones puras. `useLocationViewModel` y `useMapViewModel` son ViewModels. `UserLocationMarker` y `ArrivalBanner` son Views puras sin lógica de negocio. |
| IV. Un test por criterio | ✅ | 6 CA → 6 pruebas + 1 para Haversine. Ver tabla de mapeo. |
| V. Una sola fuente de verdad | ✅ | `ZOO_BOUNDS`, `ARRIVAL_RADIUS_METERS` y `ZOO_ENTRANCE_SVG` en `zoo.ts`. El fixture de POIs es la única fuente de datos. Posición GPS solo en `useLocationViewModel`. |
| VI. Inglés código / español UI | ✅ | Identificadores y rutas en inglés. Mensajes ("¡Llegaste a…", "buscando ubicación…", diálogo de permiso) en español. |

---

### Riesgos y decisiones

- **ADR 0016** — Aceptado. `expo-location ~57.0.22` instalada.
- **SVG de prueba:** el punto azul no será preciso visualmente hasta tener el SVG real y las coordenadas medidas en campo. No bloquea el desarrollo; sí bloquea la demo real en el zoológico.
- **Coordenadas sintéticas en POIs:** los campos `gpsLat`/`gpsLon` del fixture serán `null` o valores aproximados hasta la medición. La geocerca funcionará en Jest con coords sintéticas.
- **`watchPositionAsync` en Jest:** se mockea completamente en `test-support/locationMocks.ts`; no hay llamadas reales al GPS en tests.

---

### Orden de implementación (tareas)

| Paso | Tarea | Depende de |
|---|---|---|
| 1 | Crear `src/utils/haversine.ts` + test | — |
| 2 | Crear `src/constants/zoo.ts` con bounds sintéticos | — |
| 3 | Crear `src/utils/geoTransform.ts` + test | Paso 2 |
| 4 | Crear `test-support/locationMocks.ts` (mock expo-location) | — |
| 5 | Crear `src/viewmodels/useLocationViewModel.ts` | Pasos 2, 3, 4 |
| 6 | Actualizar `MapPlace` en modelos: añadir `gpsLat?`, `gpsLon?` | — |
| 7 | Actualizar fixture `MOCK_MAP_PLACES` con coords sintéticas | Paso 6 |
| 8 | Actualizar `useMapViewModel`: añadir `destinationPlaceId`, `arrivedAtPlace`, geocerca | Pasos 1, 5, 6 |
| 9 | Crear `UserLocationMarker.tsx` | Paso 5 |
| 10 | Crear `ArrivalBanner.tsx` | Paso 8 |
| 11 | Actualizar `MapScreen.tsx` | Pasos 5, 9, 10 |
| 12 | Tests de `mapScreen.test.tsx` y `mapViewModel.test.ts` | Pasos 4, 8, 11 |
| 13 | Crear `docs/007-map-v2-coords.md` | — |

### Aprobación

- **Plan aprobado:** Aprobado (funcional y técnico).
- **Revisión técnica:** pendiente de registro; no bloquea las tareas.
- **Alcance V2 (este plan):** CA-08, CA-09, CA-10, CA-11 — punto azul, permiso GPS, posición inicial en entrada, transformación geoTransform. Sin línea al destino ni detección de llegada.
- **Alcance V2.1 (plan futuro):** CA-12 — selección de recinto destino, línea SVG hacia el destino, detección de llegada (haversine), `ArrivalBanner`. Requiere su propia enmienda de plan y tasks cuando se inicie.

---

## Enmienda V2.1 — Ruta hacia el destino y Detección de Llegada (CA-12, CA-14)

- Spec: `apps/mobile/specs/007-map-location.md` (Enmienda V2.1, Aprobada)
- Estado del plan: **Aprobado**
- Alcance: CA-12, CA-14 (Ruta punteada SVG, cálculo Haversine de proximidad ≤ 10 m y banner visual de llegada).

### Diseño técnico detallado V2.1

#### 1. Cálculo geodésico Haversine (`src/utils/haversine.ts`)
```ts
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number;
```
Fórmula de semiverseno:
$a = \sin^2(\Delta \varphi / 2) + \cos(\varphi_1) \cdot \cos(\varphi_2) \cdot \sin^2(\Delta \lambda / 2)$
$c = 2 \cdot \text{atan2}(\sqrt{a}, \sqrt{1 - a})$
$d = R \cdot c$ (con $R = 6,371,000\text{ m}$).

#### 2. Constantes geográficas (`src/constants/zoo.ts`)
- `ARRIVAL_RADIUS_METERS = 10`
- `ROUTE_LINE_COLOR = '#1976D2'`
- `ROUTE_LINE_DASH = '8, 6'`

#### 3. Componente de ruta SVG (`src/components/map/DestinationRouteLine.tsx`)
- Renderiza dentro de un `<Svg>` sobre el mapa una `<Line>` punteada:
  - `x1 = userPosition.svgX`
  - `y1 = userPosition.svgY`
  - `x2 = destinationPlace.mapX * SVG_WIDTH`
  - `y2 = destinationPlace.mapY * SVG_HEIGHT`
  - `stroke={ROUTE_LINE_COLOR}`
  - `strokeWidth={3}`
  - `strokeDasharray={ROUTE_LINE_DASH}`
- Si no hay destino o no hay `userPosition`, no renderiza nada (`null`).

#### 4. Componente de aviso de llegada (`src/components/map/ArrivalBanner.tsx`)
- Banner inferior accesible tipo Card con:
  - Texto destacado: *"¡Llegaste a {place.name}!"*
  - Icono o indicador visual accesible
  - Botón *"Entendido"* para descartar y limpiar el aviso (`onDismiss`)

#### 5. Ampliación del ViewModel (`src/viewmodels/useMapViewModel.ts`)
- `destinationPlaceId: string | null`
- `destinationPlace: MapPlace | null` (calculado de `places.find(...)`)
- `arrivedAtPlace: MapPlace | null`
- `setDestination: (id: string | null) => void`
- `dismissArrival: () => void`
- `checkArrival: (userLat: number, userLon: number) => void`
  - Si `destinationPlace` tiene `gpsLat` y `gpsLon`, calcula `haversineMeters(userLat, userLon, dest.gpsLat, dest.gpsLon)`.
  - Si distancia $\le 10\text{ m}$ y no fue descartado previamente para este destino, asigna `arrivedAtPlace = destinationPlace` y resetea `destinationPlaceId = null`.

---

## Enmienda V2.2 — Controles Interactivos del Mapa: Zoom, Desplazamiento y Centrado (CA-15, CA-16, CA-17)

- Spec: `apps/mobile/specs/007-map-location.md` (Enmienda V2.2, Aprobada)
- Estado del plan: **Aprobado**
- Alcance: CA-15, CA-16, CA-17 (Zoom `+`/`-`/`1x`, desplazamiento acotado del lienzo y centrado en la ubicación del visitante).

### Diseño técnico detallado V2.2

#### 1. Utilidad pura de cámara/viewport (`src/utils/mapViewport.ts`)
Centraliza los cálculos matemáticos del visor para mantener los componentes y ViewModels limpios y 100 % testeables en Jest:
- Constantes exportadas en `src/constants/zoo.ts`:
  - `MIN_ZOOM_SCALE = 1.0`
  - `MAX_ZOOM_SCALE = 2.5`
  - `ZOOM_STEP = 0.5`
  - `CENTER_LOCATION_ZOOM = 2.0`
- Funciones puras en `src/utils/mapViewport.ts`:
  - `clampZoom(scale: number): number` — limita `scale` al rango `[MIN_ZOOM_SCALE, MAX_ZOOM_SCALE]` redondeado a 2 decimales.
  - `clampPan(panX: number, panY: number, scale: number, maxRange?: number): { panX: number; panY: number }` — si `scale <= 1`, devuelve `{ panX: 0, panY: 0 }`; si `scale > 1`, acota `panX` y `panY` dentro de `[-maxOffset, +maxOffset]` proporcional a `(scale - 1)` para que el mapa nunca salga del contenedor.
  - `computeCenterPanForSvgPoint(svgX: number, svgY: number, scale: number): { panX: number; panY: number }` — calcula el desplazamiento necesario para centrar un punto `(svgX, svgY)` del `viewBox` (`1000 × 1400`) en el centro del lienzo, aplicando `clampPan`.

#### 2. Componente de controles accesibles (`src/components/map/MapViewportControls.tsx`)
Barra flotante de botones accesibles sobre la esquina del mapa (usando solo tokens semánticos de `src/theme/tokens.ts`, sin hex fijos):
- Botón **"Acercar mapa"** (`+`, `testID="map-zoom-in"`, `accessibilityLabel="Acercar mapa"`, deshabilitado cuando `zoomScale >= MAX_ZOOM_SCALE`).
- Botón **"Alejar mapa"** (`-`, `testID="map-zoom-out"`, `accessibilityLabel="Alejar mapa"`, deshabilitado cuando `zoomScale <= MIN_ZOOM_SCALE`).
- Botón **"Restablecer vista"** (`1x`, `testID="map-zoom-reset"`, `accessibilityLabel="Restablecer vista del mapa"`).
- Botón **"Centrar en mi ubicación"** (`◎`, `testID="map-center-location"`, `accessibilityLabel="Centrar en mi ubicación"`), renderizado cuando `canCenterLocation` es `true` (`userPosition != null`).

#### 3. Integración en `MapScreen.tsx`
- El contenedor `styles.canvas` mantiene `overflow: 'hidden'` como máscara del visor.
- Dentro de `styles.canvas`, una vista transformada (`testID="map-viewport-content"`) envuelve conjuntamente `<ZooMapSvg>`, `<DestinationRouteLine>`, los `<MapMarker>` y `<UserLocationMarker>`, aplicándoles `transform: [{ scale: zoomScale }, { translateX: panX }, { translateY: panY }]`. Así todos los elementos escalan y se desplazan en perfecta sincronía.
- Incluye un `PanResponder` ligero para arrastrar el lienzo cuando `zoomScale > 1`, además de botones accesibles para cumplir `CA-07` y `RN-16`.

### Mapeo de criterios a pruebas (V2.2)

| Criterio | Prueba automatizada | Ubicación |
|---|---|---|
| **CA-15** Controles de zoom accesibles | `test-ca-15`: acercar, alejar y restablecer vista actualizan escala y mantienen sincronizado el lienzo | `__tests__/mapViewport.test.tsx` |
| **CA-16** Desplazamiento acotado | `test-ca-16`: `clampPan` acota desplazamientos dentro de los bordes y fuerza `(0, 0)` en `1.0x` | `__tests__/mapViewport.test.tsx` |
| **CA-17** Centrar en mi ubicación | `test-ca-17`: botón "Centrar en mi ubicación" centra sobre `userPosition` y no aparece si no hay GPS | `__tests__/mapViewport.test.tsx` |

### Constitution Check (V2.2)

| Principio | Cumple | Evidencia |
|---|---|---|
| I. Stack mínimo y portable | ✅ | Cero dependencias nuevas; usa APIs de React Native incluidas en el stack. |
| II. La spec manda | ✅ | Spec, plan y tasks actualizados con CA-15 a CA-17. |
| III. Lógica separada de UI | ✅ | Cálculos de límites y centrado en `src/utils/mapViewport.ts` (funciones puras). |
| IV. Un test por criterio | ✅ | Pruebas nombrando `CA-15`, `CA-16` y `CA-17` en `__tests__/mapViewport.test.tsx`. |
| V. Una sola fuente de verdad | ✅ | Constantes de zoom en `src/constants/zoo.ts`. |
| VI. Inglés código / español UI | ✅ | Código en inglés; etiquetas accesibles y textos en español. |

---

## Enmienda V3 — Grafo de Senderos Peatonales, Pathfinding y Estimación de Caminata (CA-18, CA-19, CA-20)

- **Spec:** `apps/mobile/specs/007-map-location.md` (Enmienda V3, Aprobada)
- **Estado del plan:** **Aprobado**
- **Alcance:** CA-18, CA-19, CA-20 (Grafo de andadores peatonales, algoritmo Dijkstra en memoria, polilínea SVG por pasillos e insignia accesible de distancia/tiempo a pie).

### Arquitectura V3

```mermaid
flowchart LR
    GPS[GPS del visitante] --> NearestNode[Proyectar a nodo de andador más cercano]
    NearestNode --> Dijkstra[Algoritmo Dijkstra en memoria]
    Destination[Recinto Destino] --> DestNode[Nodo de acceso al recinto]
    DestNode --> Dijkstra
    Dijkstra --> Polyline[Polilínea SVG por andadores]
    Dijkstra --> DistanceTime[WalkEstimateBadge: metros y minutos a pie]
```

### Componentes y módulos de V3:
1. `src/constants/zooPaths.ts`:
   - Define `PathNode` (`id`, `svgX`, `svgY`) y `PathEdge` (`from`, `to`), modelando el pasillo de entrada, el anillo de la Plaza central y las bifurcaciones a Felinos, Aves, Acuario, Reptiles, Herbívoros y Servicios.
   - Exporta `WALKING_SPEED_MPS = 1.1` y `SVG_UNIT_TO_METERS = 0.42`.
2. `src/utils/pathfinding.ts`:
   - `findNearestPathNode(svgX, svgY, nodes)`: proyecta cualquier coordenada al nodo peatonal más cercano.
   - `findShortestPath(startNodeId, endNodeId, nodes, edges)`: algoritmo Dijkstra que devuelve la lista óptima de nodos y su longitud en unidades SVG.
   - `computeWalkRoute(start, destination, nodes?, edges?)`: devuelve `{ points, svgPointsString, distanceMeters, estimatedMinutes }`.
3. `src/components/map/DestinationRouteLine.tsx`:
   - Traza la polilínea SVG (`<Polyline testID="destination-route-polyline">`) siguiendo los puntos devueltos por `computeWalkRoute` dentro del contenedor `<Svg testID="destination-route-line">`.
4. `src/components/map/WalkEstimateBadge.tsx`:
   - Insignia accesible (`testID="walk-estimate-badge"`) construida con tokens semánticos que muestra *"Ruta a {place.name}: ~{distanceMeters} m • {estimatedMinutes} min a pie"*.

### Mapeo de criterios a pruebas (V3)

| Criterio | Prueba automatizada | Ubicación |
|---|---|---|
| **CA-18** Camino mínimo en grafo peatonal | `test-ca-18`: `findShortestPath` y `computeWalkRoute` trazan ruta por nodos de pasillos y manejan nodos aislados | `__tests__/pathfinding.test.ts` |
| **CA-19** Estimación de distancia y tiempo | `test-ca-19`: calcula metros ($\ge 1$) y minutos a pie a $1.1\text{ m/s}$ proporcionales a la ruta | `__tests__/pathfinding.test.ts` |
| **CA-20** Polilínea e insignia en pantalla | `test-ca-20`: renderiza polilínea multi-segmento y `WalkEstimateBadge` al fijar destino, ocultándolos al cancelar | `__tests__/mapPathRoute.test.tsx` |

### Constitution Check (V3)

| Principio | Cumple | Evidencia |
|---|---|---|
| I. Stack mínimo y portable | ✅ | Cero dependencias nuevas; usa `<Polyline>` de `react-native-svg` (ADR 0015). |
| II. La spec manda | ✅ | Spec, plan y tasks actualizados con CA-18 a CA-20. |
| III. Lógica separada de UI | ✅ | Grafo en `src/constants/zooPaths.ts` y Dijkstra en `src/utils/pathfinding.ts`. |
| IV. Un test por criterio | ✅ | Pruebas `test-ca-18`, `test-ca-19` y `test-ca-20`. |
| V. Una sola fuente de verdad | ✅ | Nodos de sendero centralizados en `zooPaths.ts`. |
| VI. Inglés código / español UI | ✅ | Código en inglés; textos de UI y etiquetas accesibles en español. |

## Enmienda correctiva — CA-07 y CA-17

- Estado: aprobado (Equipo ARCA-NB).
- Los criterios CA-07 y CA-17 ya están aprobados en la spec; esta enmienda corrige divergencias detectadas por las pruebas existentes, sin cambiar su comportamiento esperado.

La prueba de CA-17 demuestra que el botón de centrar no aplica el zoom previsto de 2x. La corrección usará `CENTER_LOCATION_ZOOM` al actualizar la escala y calculará el desplazamiento con esa misma escala para que el punto azul quede centrado.

Los tests CA-07/arquitectura encontraron valores hexadecimales y `rgba()` en fuentes de `src/components/` y `src/screens/`. La corrección trasladará esos valores a tokens semánticos de `@arca/tokens`, incluidos tokens semánticos de información, éxito y superficies translúcidas cuando sean necesarios. Los componentes y pantallas consumirán los tokens; no se relajarán las pruebas arquitectónicas.

Archivos funcionales y de estilo afectados se determinarán mediante la búsqueda automatizada de literales en `apps/mobile/src/components/` y `apps/mobile/src/screens/`. Se actualizará `packages/tokens/index.ts` únicamente para los roles semánticos que no existan. La suite de arquitectura y la de CA-17 serán la evidencia de aceptación.

### Implementación y evidencia local

Las correcciones ya presentes en el árbol local se revisaron para su publicación. `MapScreen` aplica el zoom de centrado y los componentes del mapa consumen los nuevos roles de `@arca/tokens` a través de su adaptador. Las constantes cromáticas locales de ubicación/ruta se sustituyen por tokens. Se conservan las pruebas y sus expectativas.

La ejecución dirigida de `architecture.test.ts`, `mapAccessibility.test.tsx` y `mapViewport.test.tsx` aprobó 3 suites y 11 pruebas. No hay verificación visual nueva en dispositivo; no se declara ese resultado como validado visualmente.

## Enmienda V5 — Búsqueda de servicios y filtro de zoo_place

- Estado: aprobada por solicitante en sesión (2026-11-27).
- CA: CA-24, CA-25, CA-26. RN: RN-22, RN-23.
- Cambios: `useMapMarkers` excluye `zoo_place` en `animal` y conserva servicios y accesos en `service` (mobile-019 CA-09); `SearchScreen`/ruta buscan animales y servicios/lugares; foco de mapa acepta `zoo-place-{id}`.
- Pruebas: `mapScreen.test.tsx` (CA-04/CA-26), `exploration.test.tsx` y verificación manual indicada al usuario.

## Enmienda · Carga progresiva y respuesta de los filtros

- Alcance aprobado por la persona solicitante y continuidad de cambios autorizada el 4 de diciembre de 2026. Mantiene el diseño de capas y filtros de [mobile-019 CA-09](019-visitor-presentation-fixes.md).
- Las cuatro lecturas del ViewModel se inician en paralelo. Recintos y zonas determinan el estado general de carga. Lugares y nodos se incorporan al terminar sus propias lecturas. Una revisión de carga impide que una lectura anterior reemplace los datos vigentes.
- La carga de lugares remotos controla el aviso de destino inexistente y el estado vacío de los filtros que muestran servicios. Se comprueba con respuestas demoradas en `mapViewModel.test.ts` y `mapScreen.test.tsx`. `navigation.test.tsx` verifica el foco por recinto o especie y permite fijar y cancelar el destino desde la ruta real.
- La caché de lugares devuelve sus datos antes de completar la petición y comunica al ViewModel el resultado fresco, con la misma protección por revisión que los recintos. El filtro solo cambia qué marcadores se ven. La regresión se cubre en `apiMapRepository.branches.test.ts`, `mapViewModel.test.ts` y `mapScreen.test.tsx`.
- El contenedor del aviso de carga no participa en la recepción de toques. `mapScreen.test.tsx` verifica los filtros y la selección con lecturas demoradas. `mapViewport.test.tsx` comprueba los gestos con el aviso visible.
- Preparar los grupos de recintos cuando cambian los datos y seleccionar el grupo actual al tocar el filtro. Conservar el SVG independiente de los marcadores y reutilizar los grupos de hitboxes existentes. Mantener rutas, caché y operación sin red. No se añade un contrato, dependencia ni cambio de esquema.
- CA-21, CA-22 y CA-23 se comprueban en `mapViewModel.test.ts` con datos disponibles mientras otras lecturas siguen pendientes. CA-02 y mobile-019 CA-09 se verifican en las pruebas del ViewModel y de `mapScreen.test.tsx`, más la comparación en Android.
