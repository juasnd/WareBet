# Recuperación de contraseña por correo

Flujo: solicitar código → verificar seis dígitos → escribir y confirmar nueva contraseña → iniciar sesión. Acceso desde «¿Olvidaste tu contraseña?» en el login o `/recuperar`.

## Envío real pendiente de configuración

No existía un proveedor SMTP configurado. Se agregó Nodemailer y se prepararon variables privadas vacías en `backend/.env`; no se inventaron credenciales ni se enviaron correos reales durante las pruebas.

```dotenv
SMTP_HOST=smtp.tu-proveedor.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=correo-remitente
SMTP_PASS=credencial-smtp
MAIL_FROM=WareBet <correo-remitente>
```

Para puerto 587 se exige STARTTLS. Para TLS directo usa puerto 465 y `SMTP_SECURE=true`. La verificación de certificado no se desactiva. No colocar estas credenciales en variables VITE ni en el repositorio. Reiniciar `node server.js` después de completar el entorno.

Gmail puede utilizar `smtp.gmail.com`, puerto 587 y una contraseña de aplicación cuando la cuenta admita esa opción y tenga verificación en dos pasos. [Requisitos oficiales de Google](https://support.google.com/accounts/answer/185833?hl=es). No utilizar la contraseña habitual de la cuenta.

Sin configuración, la solicitud devuelve HTTP 503 explícito. Con configuración, la respuesta de solicitud es genérica para no revelar si existe una cuenta. La entrega SMTP ocurre en segundo plano; si el proveedor falla se invalida el código y se registra únicamente un mensaje operativo sin destinatario, código ni credenciales. Una respuesta 202 no certifica entrega al buzón.

## API añadida

- `POST /api/auth/recovery/request`: `{correo}`; 202 genérico.
- `POST /api/auth/recovery/verify`: `{correo,codigo}`; devuelve un token de autorización temporal.
- `POST /api/auth/recovery/reset`: `{correo,token,clave_nueva,clave_confirmacion}`; `{ok:true}`.

Se mantienen los endpoints y reglas existentes. Solo la confirmación con autorización válida actualiza el hash de contraseña y la fecha de actualización de la cuenta activa. No hay migraciones ni tablas nuevas.

## Controles y límites

Código criptográficamente aleatorio, seis dígitos, diez minutos y cinco intentos. Se conserva un HMAC en memoria, nunca el código en texto. Una verificación correcta consume el código y emite un token aleatorio de 256 bits válido durante cinco minutos; solo se guarda su HMAC. El token se consume antes de esperar a bcrypt/SQL para impedir reutilización concurrente. La nueva clave se almacena con bcrypt (coste 12), y el UPDATE comprueba que la cuenta esté activa y conserve el hash previo.

Reenvío cada 60 segundos, cinco solicitudes por correo/hora y veinte operaciones por IP/15 minutos. Respuestas sin caché. Código y token no se escriben en logs ni almacenamiento del navegador.

Los desafíos viven en memoria del proceso: reiniciar la API los invalida. Antes de desplegar varios workers se necesita un almacén compartido con expiración y consumo atómico. Los JWT anteriores mantienen la caducidad original porque el backend existente no implementa revocación global de sesiones; esta función no debe presentarse como recuperación integral de una cuenta comprometida.

Recomendaciones contrastadas con [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Verificación

Diez pruebas de servicio con base y correo simulados: código, privacidad de respuesta, expiración, intentos, consumo único, actualización bcrypt, token expirado, límites, configuración ausente, fallo SMTP y concurrencia. Tres pruebas E2E verifican el recorrido, las contraseñas distintas, código inválido y SMTP ausente. Ninguna prueba cambia claves reales ni envía correo a usuarios.
