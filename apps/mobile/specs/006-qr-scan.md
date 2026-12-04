# 006 · qr-scan

- App dueña: `mobile`
- Apps/paquetes afectados: `mobile`
- Estado: Implementada
- Solicitada: 2026-11-01
- Aprobada: 2026-11-01
- Aprobación funcional: Aprobada
- Equivalencia en el documento de decisiones previas: 005

> [Mobile-019](019-visitor-presentation-fixes.md) documenta el ciclo de vida de la cámara, el reintento de la vista previa y su relación con la entrada manual.

## Problema y contexto

La pestaña «Escanear» del prototipo (`mobile-002`) simula resultados con botones de demostración y rutas mock. Con `mobile-005` implementada, la cola (`submitScan`), la API (`api-005` → `POST /api/v1/visitor/discoveries`) y las pantallas de resultado ya existen; falta leer el QR físico del recinto con la cámara y entregar el código opaco del recinto (`enclosure_qr_codes.code`) a esa cola.

La validación de puntos, especies y estados de resultado la hace el servidor; esta spec no añade endpoints ni migraciones.

## Objetivos

- Escaneo real de QR con cámara en Android (Expo SDK 57), permiso explícito y textos en español.
- Normalizar el payload leído a código opaco y llamar `submitScan(code)` de `mobile-005`.
- Alternativa accesible si se niega la cámara: entrada manual del código.
- Navegar a la pantalla de resultado unificada (`scan-result`) según `ScanPresentation` de la cola.
- Retirar del flujo de producción la simulación mock y las rutas legacy de resultado QR.

## Fuera de alcance

- Lógica de servidor, puntos y reglas (`api-005`).
- Cola offline, reintentos y pantallas de resultado (`mobile-005`).
- Colocación y reposición física de QR (operación del zoológico; la hoja imprimible queda en `dashboard-013` y la gestión en `api-020`; generación con `arca:generate-qr-codes` en `api-005`).
- iOS.
- Nueva spec o endpoints API.

## Actores y permisos

| Actor/rol | Necesidad | Permisos requeridos |
|---|---|---|
| Visitante (cuenta del tutor) | Escanear QR de recinto | Sesión `visitor` activa; permiso `CAMERA` en Android para lectura automática |

Sin sesión autenticada, la pestaña redirige al flujo de inicio de sesión (ADR 0011).

## Historias de usuario

- Como visitante, quiero escanear el QR del recinto con la cámara para registrar el descubrimiento sin escribir el código.
- Como visitante, quiero escribir el código a mano si no puedo usar la cámara, para no quedar bloqueado.
- Como visitante, quiero ver el mismo resultado que ya define la app tras un escaneo válido o inválido.

## Criterios de aceptación

- **CA-01:** Dada la pestaña Escanear con sesión activa, cuando el visitante la abre por primera vez en el dispositivo, entonces la app solicita permiso de cámara con una sola frase en español y el botón «Permitir cámara» antes de mostrar la vista en vivo. El campo para escribir el código sigue en la misma pantalla. Enmienda visual.
- **CA-02:** Dado permiso concedido, cuando la cámara decodifica un QR, entonces la app normaliza el contenido a código opaco del zoológico: acepta texto plano con el formato vigente o extrae el código desde una URL (último segmento de ruta o parámetro `code`) cuando corresponda; ignora lecturas duplicadas del mismo código durante ~2 s (debounce). Si el contenido no es válido, la app muestra un mensaje genérico sin revelar el formato esperado.
- **CA-03:** Dado permiso denegado o revocado, cuando el visitante usa Escanear, entonces muestra mensaje accesible en español, opción de abrir ajustes del sistema si está disponible, y un formulario de **entrada manual** (campo + botón «Registrar código») que usa el mismo flujo que CA-02.
- **CA-04:** Dado un código normalizado, cuando se envía, entonces la app llama `submitScan(code)` una sola vez por intento de usuario (indicador de carga mientras procesa); al resolver, navega a `scan-result` con los datos de `ScanPresentation` (`discovered`, `already_discovered`, `empty_enclosure`, `invalid_code`, `inactive_code`, `expired_scan`, `pending`, `rate_limited`). `empty_enclosure` es el aviso de `mobile-005` CA-07 cuando el recinto no tiene animales en exhibición (enmienda aprobada).
- **CA-05:** Dado el código de la app, cuando se revise, entonces cumple MVVM: ruta/pantalla → ViewModel de escaneo → `submitScan`; la pantalla no llama a la API ni escribe en la cola directamente.
- **CA-06:** Dada la suite Jest, cuando se ejecute, entonces hay pruebas que nombran cada CA-xx: permisos simulados, normalización de payload, envío a `submitScan` mockeado y navegación; el README o comentario de prueba documenta que el simulador no valida la cámara real.
- **CA-07:** Dada la app sin sesión autenticada, cuando el visitante abre Escanear, entonces redirige al inicio de sesión sin abrir la cámara.

## Reglas de negocio

- **RN-01:** Un intento de escaneo o envío manual genera un `client_scan_id` en la cola (`mobile-005`); la app no reutiliza IDs entre intentos distintos.
- **RN-02:** El código enviado a la API debe ser el opaco del recinto; la app no interpreta puntos, especies ni logros.
- **RN-03:** La dependencia de cámara es `expo-camera` (SDK 57), autorizada por ADR 0022; no se instala `react-native-vision-camera`.
- **RN-04:** No se almacenan fotogramas ni imágenes de la cámara; solo el string del código en tránsito hacia la cola.
- **RN-05:** Mensajes y etiquetas en español; identificadores en inglés (Constitución VI).
- **RN-06:** Solo Android; `usesCleartextTraffic=false` se mantiene en builds de producción.
- **RN-07:** En `__DEV__`, pueden conservarse atajos de simulación solo si no sustituyen CA-02 en builds de release.

## Datos, privacidad y auditoría

La cámara procesa el QR en el dispositivo; no se suben imágenes al servidor. El código leído se trata como dato no sensible en tránsito hacia `discoveries`. Los tokens siguen en `expo-secure-store` (spec 004).

## Flujos y errores

1. Sesión activa → Escanear → permiso cámara → lectura → `submitScan` → `scan-result`.
2. Permiso denegado → mensaje + entrada manual → `submitScan` → `scan-result`.
3. Sin red → `submitScan` encola (`pending`) → pantalla de resultado acorde.
4. 401 → refresh de sesión (spec 004); 429 → mensaje de espera en resultado.

## Dependencias, riesgos y preguntas

- **Dependencias/ADR:** `mobile-004` (sesión), `mobile-005` (`submitScan`, cola, resultados), `api-005` (contrato `discoveries`), ADR 0004, **ADR 0022** (`expo-camera`).
- **Riesgos:** variación de cámara entre dispositivos; QR físicos deben existir y estar activos en BD.
- **Decisiones:**
  - Se optó por incluir entrada manual del código, porque el visitante debe poder registrar un hallazgo si la cámara no está disponible.
  - Se optó por la dependencia `expo-camera` (ADR 0022).
  - La impresión y colocación de códigos QR quedan fuera de alcance.
  - No se creó spec de API adicional, porque `api-005` cubre el contrato.

## Revisión

- Aprobación: Aprobada.
- Cierre: Implementada. Suites `__tests__/qr/` y escaneo en navegación en verde; `expo-camera` instalado (ADR 0022). Sin cambios API (`api-005`).
- Evidencia/enlaces: `apps/mobile/specs/005-visitor-progress.md`, `apps/api/specs/005-visitor-progress.md`, `docs/adr/0022-expo-camera-qr-scan.md`.
