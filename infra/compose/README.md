# Demo local ARCA-NB en zoo.rocks

El Compose raíz levanta MySQL 8.0.46, Laravel con PHP 8.4, cola, programador, Nginx y Cloudflare Tunnel. Nginx sirve Dashboard, ZooHealth y el portal público. Android se distribuye mediante EAS.

## Usar el MySQL existente

En la Mac que ya ejecuta `arca-mysql-local`, el archivo `compose.existing-db.yaml` conecta Laravel a la red `servidor-bd-docker_default`. El contenedor existente sigue administrado por su Compose y el volumen de la BD permanece donde está.

1. Asegúrate de que `arca-mysql-local` esté activo. En `.env.runtime` utiliza `DB_DATABASE=arca_pruebas`, el usuario de aplicación MySQL y su contraseña. El override fija `DB_HOST=arca-mysql-local` para los contenedores. Ese nombre no depende de la IP de la Mac. El responsable de BD proporciona la cuenta de aplicación con los permisos de operación necesarios.
2. Conserva en `.env.runtime` el `APP_KEY` correspondiente a la base y el titular si ya está configurado. Mantén los ajustes de HTTPS, URLs, cookies y proxy de la demo. `.env.database` solo inicializa el MySQL nuevo del Compose y sus credenciales no intervienen al usar el servidor existente.
3. Para comprobar la conexión antes de publicar, ejecuta `docker compose -f compose.yaml -f infra/compose/compose.existing-db.yaml up -d nginx`. Cuando hayas comprobado los datos y el túnel esté listo, copia `infra/compose/compose.existing-db.yaml` a `compose.override.yaml`, que se queda fuera de Git. A partir de ahí `docker compose up -d` levanta los servicios contra esa base. Evita levantar dos workers o programadores sobre la misma cola durante la demo.

Si existen archivos subidos localmente que no están en la imagen, incorpora los medios ficticios correspondientes al volumen del disco indicado por el entorno para que las referencias de la base sigan resolviendo.

## Preparación por computadora

1. Comprueba que Docker esté activo y que los rangos Docker `172.30.33.0/28` y `172.30.34.0/28` estén disponibles. Si se ajustan, actualiza Compose, la confianza de proxies y la IP del conector que usa Nginx.
2. Prepara `infra/compose/.env.database` y `infra/compose/.env.runtime` con las plantillas adjuntas. Mantén los archivos privados. Define contraseñas distintas para root y aplicación, usa la misma contraseña de aplicación en ambos archivos y genera la clave Laravel. Configura el titular de demo y los servicios externos que se van a presentar. `PUSH_CA_BUNDLE` vacío usa el almacén de confianza del contenedor.
3. Levanta la BD aislada con `docker compose up -d mysql`. El responsable de BD prepara allí `arca_pruebas` con el procedimiento aprobado y datos ficticios. Conserva la base local anterior y cualquier respaldo por separado. Si se trasladan cuentas con 2FA existente, coordina la clave de cifrado correspondiente o prepara cuentas nuevas con 2FA para la demo. Comprueba que el esquema y permisos coincidan con el código.
4. Levanta el stack sin publicar con `docker compose up -d nginx queue scheduler`. Comprueba las rutas con `python3 infra/compose/check_http.py`. Las pruebas de sesión y PWA con cookies seguras deben realizarse vía HTTPS.
5. Crea un túnel administrado de forma remota en Cloudflare. Publica `api.zoo.rocks`, `dashboard.zoo.rocks`, `pwa.zoo.rocks` y `portal.zoo.rocks`, todos con servicio `http://nginx:80`. Guarda el token en `infra/compose/secrets/cloudflare-tunnel-token`, fuera de Git. Protege el directorio con permisos `700` y permite la lectura del archivo montado al usuario del contenedor (por ejemplo, modo `644` dentro de ese directorio privado). En caso de usar un archivo alterno, configura `ARCA_TUNNEL_TOKEN_FILE`.
6. Ejecuta `docker compose up -d`. Confirma que el túnel aparece como saludable en Cloudflare y prueba los cuatro hosts desde otra red. El endpoint `https://api.zoo.rocks/api/v1/news` debe responder con datos de demo antes de generar el APK.

## Android y operación

La URL pública de Android está en EAS `preview` como `EXPO_PUBLIC_API_URL=https://api.zoo.rocks/api/v1`. Con acceso al proyecto `@arca-nb/mobile`, ejecuta desde `apps/mobile`:

```bash
npx eas-cli build --platform android --profile preview
```

Verifica el APK instalado con Wi-Fi y datos móviles. Para avisos, configura FCM v1 en el proyecto de Expo, habilita `PUSH_ENABLED` en Laravel, recrea los servicios y publica un evento ficticio con el dispositivo registrado. La rotación de `EXPO_ACCESS_TOKEN` requiere recrear el worker con el ambiente actualizado.

Para que lleguen los correos de verificación y recuperación, configura `MAIL_MAILER=smtp` y las variables del remitente y del proveedor en `.env.runtime`. La plantilla usa `log` para el arranque local. Conserva las credenciales fuera del repositorio. Consulta la [configuración de correo de visitantes](../../apps/api/docs/visitante-autenticacion.md#correos-de-verificación-y-recuperación).

Los volúmenes conservan la base y medios al detener o recrear servicios. `docker compose stop` conserva todo. Mantén el host despierto durante la presentación. Cambiar de red conserva los nombres del túnel. Moverse a otra computadora requiere restaurar los datos y medios en el equipo nuevo antes de activar su conector.

Para revisar la configuración usa `python3 infra/compose/check_config.py`. Para diagnosticar usa `docker compose ps` y `docker compose logs --tail=50 api nginx cloudflared queue scheduler`.
