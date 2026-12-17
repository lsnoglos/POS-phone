# NEXO POS Desarrollo · Firebase Auth Android

Módulo aislado `android/authdev`, paquete `com.nexopos.free.authdev`. No contiene el motor POS ni permite ventas, acceso comercial, Drive o datos de negocios. El módulo normal y la edición de muestra no cambian.

## Preparación y firma

1. En un equipo bajo control del propietario, crear y custodiar una clave de firma exclusiva de desarrollo. No utilizar la clave comercial ni compartirla por chat. Puede usarse Android Studio o keytool interactivo:
   `keytool -genkeypair -keystore nexo-authdev.jks -alias nexo-authdev -keyalg RSA -keysize 2048 -validity 3650`
2. Obtener las huellas públicas mediante `keytool -list -v -keystore nexo-authdev.jks -alias nexo-authdev`. Registrar SHA-1 y SHA-256 en la aplicación Android del proyecto nexo-pos-desarrollo. Conservar la misma clave para futuras compilaciones.
3. Descargar de nuevo google-services.json y colocarlo localmente en `android/authdev/google-services.json`. No subir el archivo ni la clave al repositorio. El archivo inicial recibido contiene cliente web pero no cliente Android vinculado a certificado.
4. Configurar de forma privada NEXO_AUTHDEV_KEYSTORE (ruta absoluta), NEXO_AUTHDEV_STORE_PASSWORD, NEXO_AUTHDEV_KEY_ALIAS y NEXO_AUTHDEV_KEY_PASSWORD. No imprimir contraseñas en CI. Si faltan estas variables, Gradle usa la firma debug local, que no se debe distribuir como firma estable.
5. Con JDK 17, Gradle 8.9 y Android SDK 35: `gradle -p android :authdev:assembleDebug -PnexoAuthDev=true`. APK en android/authdev/build/outputs/apk/debug/. Verificar el certificado final con apksigner verify --print-certs antes de instalar.

## Pruebas

Crear una cuenta ficticia de correo y contraseña desde Authentication > Users. Probar acceso, verificación, recuperación y cierre de sesión. Probar Google con la cuenta de prueba autorizada y comprobar la entrada de usuario en Firebase Console. No registrar cuentas comerciales ni publicar el APK. No presentar una sesión local como licencia NEXO: falta validar tokens y membresías en el servidor.

El flujo usa Firebase Auth y Credential Manager; no crea Firestore ni solicita permisos de Drive. Ver https://firebase.google.com/docs/auth/android/google-signin.

Este módulo requiere configuración real local para compilar. El CI ordinario sigue comprobando el POS; no constituye validación de este módulo. La compilación y prueba física de authdev quedan pendientes hasta disponer de firma estable y archivo actualizado.
