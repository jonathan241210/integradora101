# Autenticación del visitante

Contrato de `api-004`. La app móvil consume estos endpoints solo cuando `EXPO_PUBLIC_API_URL` tiene valor; sin esa variable sigue la cuenta simulada. Los pasos para arrancarla en cada máquina están en el README de `apps/mobile`. No hay secretos en este documento.

## Sesión

El personal entra con cookie en `/api/v1/auth/*`. El visitante entra con Bearer en `/api/v1/visitor/*`. El token de acceso dura 15 minutos, lleva la ability `visitor` y el modelo es `Visitor`. El refresh es opaco, dura 30 días y en la base solo se guarda su hash SHA-256. Cada uso rota el par. Reusar un refresh ya gastado revoca esa familia.

Un token de visitante no entra a `GET /api/v1/auth/me`. Una sesión de personal no entra a las rutas del visitante.

## Rutas

| Método y ruta | Auth | Resultado |
|---|---|---|
| `GET /api/v1/visitor/legal/privacy-notice` | Pública | `version` y `content` del aviso vigente |
| `POST /api/v1/visitor/auth/register` | Pública | 201 sin tokens y el mismo mensaje si el correo es nuevo o ya tiene cuenta. El alta nueva envía `email_verification`. El correo ya usado envía `registration_notice` y no cambia la cuenta |
| `POST /api/v1/visitor/auth/email/verify` | Pública | 200 con el par de tokens si el código es `email_verification`. 200 «Ese correo ya está registrado.» (`email_already_registered`, sin tokens) si el código es `registration_notice`. 422 si el código no sirve |
| `POST /api/v1/visitor/auth/email/resend` | Pública | 202 genérico. 1 por minuto y 5 por hora. Repite el código vigente más reciente de esos dos propósitos |
| `POST /api/v1/visitor/auth/login` | Pública | Par de tokens. 403 `email_not_verified` y envía un código `email_verification` de 6 dígitos si falta confirmar el correo |
| `POST /api/v1/visitor/auth/refresh` | El refresh | Par nuevo, o 401 si la sesión ya no es válida |
| `POST /api/v1/visitor/auth/logout` | Bearer | 204. Revoca el dispositivo |
| `POST /api/v1/visitor/auth/password/forgot` | Pública | 202 genérico. 3 por hora |
| `POST /api/v1/visitor/auth/password/reset` | Pública | Cambia la contraseña y revoca todos los tokens |
| `GET /api/v1/visitor/me` | Bearer | Correo, nombre, apodo y avatar |
| `PATCH /api/v1/visitor/me` | Bearer | Actualiza nombre, apodo y avatar |
| `PUT /api/v1/visitor/me/password` | Bearer | Cambia la contraseña y conserva esta sesión |
| `DELETE /api/v1/visitor/me` | Bearer | 204. Borrado físico si la contraseña es correcta |

La contraseña del visitante pide 8 caracteres, letras y números. El aviso provisional es la versión `2026-10` hasta que el zoológico entregue el texto definitivo.

Los límites responden 429 con «Espera N segundos e inténtalo de nuevo.»

## Correos de verificación y recuperación

El [Mailable](../src/app/Mail/VisitorAccessCodeMail.php) define los asuntos de verificación, aviso de registro y recuperación. La [plantilla Blade](../src/resources/views/mail/visitor-access-code.blade.php) define el cuerpo en español. Laravel genera los códigos y los envía al correo del visitante. El remitente y la conexión SMTP se configuran en `apps/api/src/.env`.

| Variable | Valor y procedencia para Gmail SMTP |
| --- | --- |
| `MAIL_MAILER` | `smtp` para enviar. `log` para revisar el correo en el log local de Laravel. |
| `MAIL_SCHEME` | `smtp` para usar la conexión SMTP del puerto STARTTLS. |
| `MAIL_HOST` | `smtp.gmail.com`, servidor SMTP publicado por Google. |
| `MAIL_PORT` | `587`, puerto STARTTLS publicado por Google. |
| `MAIL_USERNAME` | Dirección completa de la cuenta remitente autorizada en Google. |
| `MAIL_PASSWORD` | Contraseña de aplicación de 16 caracteres creada en la cuenta remitente, en [Contraseñas de aplicaciones de Google](https://myaccount.google.com/apppasswords). Google requiere verificación en dos pasos y disponibilidad de esta opción en la cuenta. |
| `MAIL_FROM_ADDRESS` | Dirección pública del remitente. Con este ejemplo, usa la misma cuenta de `MAIL_USERNAME`. |
| `MAIL_FROM_NAME` | Nombre que verá el visitante, por ejemplo `"Zoológico Municipal Nicolás Bravo"`. El ejemplo del repositorio hereda `APP_NAME`. |

Con otro proveedor SMTP, toma su esquema, host, puerto y credenciales del panel del proveedor. `MAIL_URL` se usa si ese ambiente configura la conexión mediante una URL SMTP. Déjalo sin configurar cuando uses las variables individuales de la tabla. `MAIL_EHLO_DOMAIN` es opcional y toma por defecto el host de `APP_URL`. `MAIL_LOG_CHANNEL` queda sin configurar si usas el canal de log predeterminado en desarrollo. [Ajustes SMTP de Gmail](https://support.google.com/mail/answer/7104828) · [Ayuda de Google sobre contraseñas de aplicación](https://support.google.com/mail/answer/185833).

Después de cambiar el `.env`, ejecuta `php artisan config:clear` desde `apps/api/src` si existe configuración cacheada y reinicia el servidor. Para comprobar la entrega desde móvil, usa una cuenta propia de prueba en el ambiente de desarrollo y solicita el código de registro o recuperación. Con `MAIL_MAILER=log`, confirma el asunto y el código en el log local. Con `MAIL_MAILER=smtp`, confirma el remitente, la recepción y la validez del código en la app. Mantén las credenciales y los códigos fuera de Git y de las evidencias compartidas.

## Progreso

`api-005` añade, con el mismo Bearer `visitor`, el alta `POST /api/v1/visitor/discoveries` y las lecturas `progress`, `collection`, `achievements` y `missions`. El servidor calcula puntos, nivel, rango, logros y misiones. Un `client_scan_id` repetido no suma puntos. Más de 30 escaneos nuevos en un minuto responde 429. El comando `php artisan arca:generate-qr-codes {recinto}` solo imprime en consola un código opaco; no imprime el QR.

Los logros activos y las misiones activas que comparten su regla aparecen aunque la especie no sea visitable. Las demás misiones con regla `species_keyword` se muestran si alguna especie visitable coincide por palabra completa en el nombre común. Solo suman avance los descubrimientos de especies que cumplen ese filtro. Si el visitante ya las descubrió por QR, consultar el progreso también puede acreditar la meta. Si la especie deja de ser visitable, la acreditación y los puntos previos se conservan. Consulta [CA-19](../specs/005-visitor-progress.md#enmienda--misiones-correspondientes-a-logros) y [CA-15 y CA-16](../specs/005-visitor-progress.md#enmienda--logros-y-misiones-de-especies-visitables).

`species_keyword` admite variantes separadas por comas y compara palabras completas del nombre común de la especie, sin distinguir mayúsculas ni acentos. Por ejemplo, `ardilla,ardillon` admite «Ardilla» y «Ardillón». Cuando una misión acompaña al logro, ambos usan la misma cadena, con el mismo orden de variantes y sin espacios alrededor de las comas. La regla versionada de «¿Ratatoskr?!» contiene actualmente `ardilla`.
