# Tareas · 033 · local-stack-named-tunnel

- [Spec](../specs/033-local-stack-named-tunnel.md)
- [Plan](../plan/033-local-stack-named-tunnel.md)

- [x] **T-01** (CA-01, CA-04, CA-05): implementar Compose, redes, salud y volúmenes dedicados.
- [x] **T-02** (CA-02, CA-05): configurar Nginx, hosts HTTPS previstos, clientes compilados y acceso a archivos.
- [x] **T-03** (CA-03, CA-06): preparar un perfil EAS de demo y configurar servicios de cola y programador.
- [ ] **T-04** (CA-01 a CA-06): añadir comprobaciones automatizadas de estructura, rutas y persistencia y ejecutar las verificaciones disponibles.
- [ ] **T-05** (CA-01, CA-04): el responsable de BD prepara los datos ficticios sin modificar el esquema.
- [ ] **T-06** (CA-02, CA-03, CA-06): publicar el túnel y comprobar desde otra red. Compilar el APK y probar datos y avisos en Android.

Evidencia de T-04: ambos builds de Docker completados. La comprobación de configuración y los siete accesos HTTP locales pasaron. La prueba nueva de medios pasó. De 12 pruebas de API seleccionadas, una prueba existente de push falló al contar siete despachos previos de momentos en la base compartida. Quedan pendientes las comprobaciones con datos de demo, persistencia tras recrear, túnel y Android físico.

Avance de T-05 y T-06: el túnel de `zoo.rocks` registró cuatro conexiones y sirve los cuatro hosts. El override local conecta Laravel a `arca-mysql-local` con la cuenta de aplicación. Por HTTPS, noticias, especies y recintos devolvieron HTTP 200. Dashboard y PWA devolvieron HTTP 204 con cookies seguras en `/sanctum/csrf-cookie`. El [APK de `preview`](https://expo.dev/accounts/arca-nb/projects/mobile/builds/f66a2dee-0c70-491f-b098-8209f0d17528) se compiló en EAS. El contenedor de Laravel autenticó con SMTP sin enviar mensajes. Queda por registrar la recepción de correo y avisos y la prueba física de Android en dos redes.
