# 033 · local-stack-named-tunnel

- App dueña: `api`
- Apps afectadas: `dashboard`, `pwa`, `web` y `mobile`
- Estado: En progreso
- Solicitante / responsable funcional: solicitante de la demo
- Aprobación funcional: solicitante, 2026-12-04, confirmada en la conversación

## Problema y objetivos

El APK Android apunta a la IP local de la API. Cambiar de red puede invalidar esa dirección y requerir otra compilación. El equipo necesita arrancar la demo desde una computadora con Docker, conservar los datos durante la operación y acceder desde otras redes mediante HTTPS con nombres fijos.

## Fuera de alcance

Alojamiento de las aplicaciones en la nube, despliegue de producción, cambios de lógica funcional y cambios de esquema. La compilación de Android es un paso de entrega separado del arranque del servidor.

## Actores e historias

| Actor | Necesidad | Permisos |
|---|---|---|
| Operador de la demo | Como operador, quiero arrancar y recuperar la demo con Docker Compose | Docker local y administración autorizada del túnel y DNS |
| Personal | Como personal, quiero abrir Dashboard y ZooHealth desde otra red | Cuenta de demo con roles y segundo factor vigentes |
| Visitante | Como visitante, quiero abrir el portal y usar el mismo APK desde otra red | Acceso público al portal y autenticación móvil cuando corresponda |

## Criterios de aceptación

- **CA-01:** Tras el aprovisionamiento inicial y la configuración local, `docker compose up -d` levanta MySQL 8.0.x, API Laravel, Nginx, portal, dashboard, PWA y conector del túnel con comprobaciones de salud para las dependencias de arranque. Cola y programador se inician con el mismo comando para las funciones que los requieren.
- **CA-02:** El Named Tunnel sirve la API en `https://api.<dominio>/api/v1` y las tres interfaces web en sus hostnames HTTPS. Nginx enruta las SPAs y conserva el proxy del mismo origen para API, Sanctum y medios en los clientes autenticados. El portal carga contenido real por HTTPS.
- **CA-03:** Un APK Android de demo usa la URL fija de la API, consulta datos reales y funciona desde Wi-Fi y datos móviles. Tras cambiar de red el host y recuperar su conexión al túnel, el mismo APK vuelve a consumir la API.
- **CA-04:** Al recrear los contenedores, se conservan los registros y los medios de prueba. Las URLs de imágenes publicadas responden antes y después de la recreación.
- **CA-05:** MySQL y los servicios internos carecen de puertos expuestos a Internet. La API conserva sus permisos y el entorno usa datos ficticios. Los secretos se suministran fuera de Git. Los clientes validan el certificado HTTPS público sin instalar una CA en Android.
- **CA-06:** En un Android con permiso de notificaciones, el APK configurado con el proyecto EAS y FCM existentes registra el dispositivo. Un evento de demo recorre la cola y genera una notificación recibida en el teléfono.

## Reglas de operación

- **RN-01:** La URL pública, las rutas DNS y el túnel permanecen al cambiar de red. El host requiere Docker activo, conectividad saliente y acceso a los volúmenes. Para mover la demo a otra computadora también se requiere restaurar el estado autorizado.
- **RN-02:** Los reinicios conservan la base y los medios. El arranque regular no restaura respaldos, no aplica migraciones y no siembra usuarios automáticamente.
- **RN-03:** En Docker la API usa el nombre DNS del servicio MySQL, las variables del ambiente y un usuario de aplicación. El proxy conserva el esquema HTTPS y limita la confianza en cabeceras a los proxies autorizados.
- **RN-05:** El operador puede reutilizar una instancia Docker que aloja la copia de `arca_pruebas`. Laravel conserva su clave para los datos cifrados y se conecta por red Docker con una cuenta de aplicación.
- **RN-04:** El token del túnel y las credenciales de base, aplicación y Expo permanecen en la configuración privada del host. Los medios privados se sirven por los mecanismos autorizados de Laravel.

## Datos, privacidad y auditoría

El ambiente utiliza la base de pruebas y datos ficticios. El responsable de BD prepara o restaura la copia de demo con el procedimiento aprobado. Consulta previa en solo lectura: el MySQL local activo reportó 8.0.46 y los 27 registros de migración coinciden por nombre con los archivos del repositorio, hasta la migración de DBR-027. Se verificó la presencia de `users`, `tickets`, `jobs` y `visitor_memories`. La propuesta no pide una DBR nueva porque conserva el esquema existente.

## Flujos y errores

Preparación inicial de DNS, credenciales y datos. Arranque de Compose, comprobación del HTTPS desde otra red y compilación del APK. Si el host duerme, el túnel pierde acceso al origen. Al recuperar conexión, conserva los nombres publicados. Los problemas de DNS, proxy, base y cola se distinguen en la guía operativa.

## Dependencias y preguntas

- La adopción de Docker Compose, Nginx y Cloudflare Tunnel para este despliegue necesita las decisiones de arquitectura aprobadas que correspondan. La entrega se coordina con `mobile-018` y `web-001`, que documenta el retiro anterior de Docker de la raíz.
- Dominio confirmado: `zoo.rocks`. Los nombres públicos serán `api.zoo.rocks`, `dashboard.zoo.rocks`, `pwa.zoo.rocks` y `portal.zoo.rocks`.
- Confirmar la copia de datos ficticios que preparará el responsable de BD y si la conexión de solo lectura al tema externo se requiere para la demo.
