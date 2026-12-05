# ADR 0034 · Compose local y Cloudflare Named Tunnel para la demo

- Estado: Aceptado
- Spec: [api-033](../../apps/api/specs/033-local-stack-named-tunnel.md)

El cambio de red del host cambia su IP local y afecta al APK instalado. El equipo necesita una URL HTTPS estable y un solo comando de arranque después de preparar DNS, credenciales y datos.

Se propone Docker Compose para orquestar Nginx, Laravel y MySQL 8.0.x en el host local, y un Cloudflare Named Tunnel administrado de forma remota para publicar cuatro subdominios de `zoo.rocks`. Nginx concentra las rutas públicas. MySQL se comunica por una red privada y conserva sus datos en un volumen. La configuración de Cloudflare se limita a infraestructura. Laravel y los clientes conservan su configuración por ambiente y pueden ejecutarse sin túnel en desarrollo.

El host debe permanecer encendido y conectado durante la demo. Para trasladarlo a otro equipo se necesita transferir la copia de datos y medios autorizados y configurar allí el conector. Las alternativas consideradas fueron usar la IP local, que cambia entre redes, y un túnel temporal, cuya URL no cumple el requisito de estabilidad.

Esta decisión se limita a la demo. Aprobación técnica confirmada por el solicitante.
