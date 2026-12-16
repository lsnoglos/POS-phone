# Acceso en preparación

1. Crear un proyecto aislado en Firebase Console. Registrar la app web y la app Android con el paquete real y las huellas de firma del entorno de pruebas. No mezclar con instalaciones anteriores.
2. En Authentication, habilitar Email/Password y Google, indicar correo de soporte, limitar dominios autorizados y revisar plantillas de verificación y recuperación. Registrar la configuración web siguiendo firebase.example.json fuera del repositorio.
3. Usar Firebase Auth modular con firebaseProvider y el SDK nativo en Android. Para vincular proveedores exigir sesión reciente y verificación explícita. Una colisión requiere iniciar sesión en la cuenta original. La cuenta Google de Drive se autoriza aparte.
4. Preparar un servidor privado con Firebase Admin y credenciales administradas, sin emulador. Pasar getAuth(app) y el ID fijado por servidor a firebaseIdentity. El SDK valida firma y revocación. No aceptar el resultado desde el cliente. Pendiente canal autenticado servidor a Control, alta de sujetos y pruebas con tokens reales. Mantener Access API denegada. Evaluar alojamiento y costos antes del despliegue.
5. Probar cuentas externas verificadas, recuperación, revocación, cambio de negocio y colisiones. Los usuarios de prueba OAuth de Google Cloud solo pueden consentir la aplicación en pruebas. Las membresías de NEXO determinan el acceso comercial.

Referencia https://firebase.google.com/docs/auth/admin/verify-id-tokens
