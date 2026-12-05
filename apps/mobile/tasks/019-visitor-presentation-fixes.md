# Tareas · 019 · Correcciones de la app tras la presentación

- Spec: [mobile-019](../specs/019-visitor-presentation-fixes.md)
- Plan: [mobile-019](../plan/019-visitor-presentation-fixes.md)
- Secuencia aprobada para implementación por la persona solicitante el 3 de diciembre de 2026.

## Implementación y pruebas

- [x] **T-01** (CA-01, CA-07): validar el paso actual del registro, conservar errores seguros por campo y automatizar el tránsito del envío del código al restablecimiento con botones compactos. Verificar ambos criterios en las pruebas de cuenta.
- [x] **T-02** (CA-02, CA-03, CA-04): compartir el catálogo y la revalidación de progreso, actualizar al confirmar QR o refrescar Colección, alinear fotos y campos, bloquear altas de favoritos no descubiertos y verificar los tres criterios en Jest.
- [x] **T-03** (CA-05, CA-09): resolver el recinto por ID de especie y separar la capa de marcadores del plano. Verificar el destino, los tres filtros y el XML estable en Jest.
- [x] **T-04** (CA-06): hacer toda la fila compacta de «Mis momentos» pulsable y verificar su acción accesible en Jest.
- [x] **T-05** (CA-08): ordenar los eventos vigentes por alta en el móvil y mostrar hasta tres. Verificar el orden, la actualización y el despliegue en Jest.
- [x] **T-06** (CA-10): recuperar la cámara por foco y primer plano y ofrecer reintento o entrada manual. Verificar el ciclo de vida del escáner en Jest.
- [x] **T-07** (CA-01 a CA-10): ejecutar Jest, TypeScript y `git diff --check`. Registrar evidencia en este checklist.
- [ ] **T-08** (CA-06, CA-09, CA-10): validar de forma nativa los bordes de «Mis momentos», el tiempo de respuesta de «Animales» y la recuperación de la cámara física. La máquina no tiene un Android conectado ni un dispositivo virtual configurado.
- [x] **T-09** (CA-02 a CA-10 y criterios relacionados en la spec): revisar los flujos contiguos y cubrir las acciones compactas, la caché del detalle, el reintento de QR, los límites de Momentos, el cambio de sesión y los observadores de ubicación.
- [x] **T-10** (`mobile-011` CA-05): comparar la cobertura de CI y la cobertura extendida por métrica y por archivo. Ejecutar TypeScript y conservar los informes locales de Jest sin versionar.

## Verificación del 3 de diciembre de 2026

- Jest desde la raíz, `npm.cmd test --workspace mobile -- --runInBand --watch=false --silent`. Pasaron 74 suites, 508 pruebas y una instantánea.
- TypeScript desde la raíz, `node node_modules/typescript/bin/tsc --noEmit -p apps/mobile/tsconfig.json`. Terminó con código 0. El manifiesto móvil no define scripts propios de formato, lint o tipos.
- `git diff --check` terminó con código 0. Los archivos modificados y nuevos pertenecen a `apps/mobile`.
- `adb devices -l` no mostró dispositivos y `emulator -list-avds` no mostró dispositivos virtuales. La prueba nativa de T-08 sigue pendiente.

## Verificación del 4 de diciembre de 2026

| Medición | Sentencias | Ramas | Funciones | Líneas |
|---|---:|---:|---:|---:|
| CI móvil | 97,97 % | 94,60 % | 98,33 % | 98,87 % |
| Extendida a todo el código de la app | 93,04 % | 87,74 % | 90,79 % | 93,88 % |

- Ambas corridas pasaron 587 pruebas en 78 suites y una instantánea. TypeScript y `git diff --check` terminaron con código 0.
- Los 41 archivos medidos por CI alcanzaron 90 % en cada métrica aplicable. La medición extendida instrumentó 183 archivos con código, excluidos los datos y mocks de demostración. En 79 de esos archivos aún existe alguna métrica individual por debajo de 85 %.
- La medición extendida se ejecutó desde la raíz con `npm.cmd run test:coverage --workspace mobile -- --runInBand --watch=false --silent --collectCoverageFrom=src/**/*.ts --collectCoverageFrom=src/**/*.tsx --collectCoverageFrom=!src/data/** --collectCoverageFrom=!src/mocks/** --coverageDirectory=coverage/review-full`. Los informes HTML están en `apps/mobile/coverage/index.html` y `apps/mobile/coverage/review-full/index.html`.
- La verificación de T-08 en un dispositivo Android sigue pendiente. Las pruebas automatizadas verifican los filtros, la estabilidad del plano y el ciclo de vida de la cámara con adaptadores simulados.


## Seguimiento del rendimiento de Mapa

La medición y las tareas pendientes de CA-09 continúan en el [checklist de mobile-007](007-map-location.md).
