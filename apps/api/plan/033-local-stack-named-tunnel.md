# Plan técnico · 033 · local-stack-named-tunnel

- Spec: [api-033](../specs/033-local-stack-named-tunnel.md)
- Estado de spec: Aprobada
- Responsable técnico: por confirmar por el equipo
- Aprobación técnica: solicitante, confirmada en la conversación

## Diseño de solución

Cloudflare termina HTTPS y entrega las solicitudes del túnel administrado a `http://nginx:80` usando la red de Compose. Nginx selecciona el sitio por hostname y rechaza hosts desconocidos. Laravel corre en PHP 8.4 con las extensiones de Composer, comparte imagen con la cola y el programador y conserva sus rutas y permisos. MySQL 8.0.x tiene su propia red interna y volumen. El conector y los procesos que lo requieren disponen de salida a Internet. No se publican puertos de MySQL ni PHP.

| Host | Destino |
|---|---|
| `api.zoo.rocks` | API Laravel y medios autorizados. Android recibe `https://api.zoo.rocks/api/v1`. |
| `dashboard.zoo.rocks` | Dashboard compilado y proxy para `/api`, `/sanctum` y medios. |
| `pwa.zoo.rocks` | ZooHealth compilada y proxy para las mismas rutas. |
| `portal.zoo.rocks` | Portal estático y API pública bajo el mismo origen. |

## Cambios y configuración

- **Infraestructura:** Compose raíz y archivos de soporte en `infra/`. Construcción por etapas con lockfiles. Healthchecks, dependencias de arranque, reinicio automático, límites de recursos y rotación de logs. Usar volúmenes nombrados para MySQL y medios. Mantener el Compose aislado de BD como referencia y documentar la transición sin reusar un volumen activo simultáneamente.
- **Laravel:** mantener el `.env` de desarrollo y preparar configuración privada separada de demo. Usar `APP_URL=https://api.zoo.rocks`, `PWA_URL=https://pwa.zoo.rocks`, `APP_DEBUG=false`, cookies seguras, lista de hosts Sanctum y orígenes explícitos. Preferir cookies por host con los proxies del mismo origen y verificar 2FA y CSRF. Nginx solo acepta cabeceras de Cloudflare desde la red del conector y reconstruye el esquema y la dirección del cliente para Laravel. Laravel solo confía en el proxy de esa red.
- **DB:** dentro de Compose, `DB_HOST=mysql`. La cuenta de Laravel usa permisos de operación y el responsable de BD carga una copia autorizada de `arca_pruebas`. No se modifica el esquema ni se abre DBR nueva. Los datos y el registro de migraciones se verifican antes de habilitar el tráfico. Identificar si la demo requiere `mysql2` y comprobarlo con una cuenta de solo lectura cuando aplique.
- **DB existente:** un override admite la copia `arca_pruebas` que ya corre en `arca-mysql-local`. Laravel, cola y scheduler se conectan por el DNS de su red Docker. Se conserva la clave Laravel asociada a los datos cifrados y se requiere una cuenta MySQL de aplicación. El responsable de BD controla el contenedor y volumen existentes.
- **Archivos:** conservar disco y enlaces de Laravel, límites de subida y URLs base HTTPS. Cargar medios de demo sin sobrescribir el volumen en cada arranque. Validar que los directorios que contienen material privado no formen parte de la raíz estática publicada.
- **Clientes:** compatibilidad con la configuración de desarrollo. La salida del portal para demo usa la ruta pública relativa a su origen en lugar de apuntar a `localhost`. Compilar PWA y dashboard una vez por versión y verificar rutas SPA, caché y actualizaciones.
- **Android y push:** usar APK de EAS para distribución interna con HTTPS y sin habilitar HTTP claro. Guardar `EXPO_PUBLIC_API_URL` en el ambiente seleccionado por el perfil después de verificar el endpoint. Mantener el mismo proyecto Expo y credenciales FCM. Ejecutar una instancia de cola y una de scheduler. Usar almacén CA de la imagen para Expo, salvo que una CA adicional sea necesaria y esté montada dentro del contenedor. La API conserva `EXPO_ACCESS_TOKEN` como secreto.
- **Cloudflare:** crear túnel administrado, publicar cuatro rutas y montar el token como archivo privado que consume `cloudflared`. Probar en dos redes. No activar una pantalla de autenticación de Cloudflare delante de las rutas consumidas por el APK.

## Mapeo de criterios a pruebas

| Criterio | Verificación automatizada prevista |
|---|---|
| CA-01 | Smoke de Compose, healthchecks y estado de servicios en `infra/`. |
| CA-02 | Solicitudes HTTPS a hosts y rutas SPA, CSRF y API con comprobación de cabeceras. |
| CA-03 | Validación de perfil y URL en Mobile, más evidencia manual con el mismo APK desde dos redes. |
| CA-04 | Prueba de reinicio con un registro y un medio ficticios del entorno autorizado. |
| CA-05 | Validación de redes y puertos de Compose, certificados HTTPS y pruebas de autorización existentes. |
| CA-06 | Prueba de encolado y envío con transporte simulado en API, más evidencia de recepción en Android con FCM real. |

## Constitution Check

| Principio | Evidencia |
|---|---|
| I | Se conserva Laravel/MySQL y la configuración por ambiente. [ADR 0034](../../../docs/adr/0034-local-compose-named-tunnel.md) aceptado. |
| II | Spec, plan y ADR aprobados por el solicitante. |
| III | Nginx y los clientes reenvían peticiones. Laravel mantiene toda lógica de negocio. |
| IV | Cada criterio tiene cobertura prevista. La aceptación física de Android complementa las pruebas automatizadas. |
| V | MySQL sigue siendo la autoridad y la demo utiliza copia autorizada de datos ficticios. |
| VI | Configuración y nombres técnicos en inglés. Guías y especificaciones en español. |

## Orden y comprobación inicial

1. Validar el plan y el ADR, desglosar tareas y preparar la configuración aislada. El `.env` actual tiene clave Laravel, usuario y contraseña de BD, sesiones y cola de base de datos y push habilitado con token. Sigue orientado a desarrollo, con depuración activa, URLs de otro origen, `PWA_URL` vacía y confianza de proxy sin configurar. El `.env` móvil apunta a otro origen.
2. Preparar y verificar la copia de demo. Arrancar Compose y probar los hosts localmente.
3. Configurar el Named Tunnel mediante una sesión Cloudflare autorizada. Verificar que DNS y HTTPS funcionan desde otra red y que se sirven los archivos. El resolvedor local no confirmó los cuatro hosts propuestos durante la inspección inicial.
4. Configurar EAS con una cuenta autorizada del proyecto, compilar el APK y verificar inicio de sesión, datos de la API y push en Android físico.
