plugins {
    id("com.android.application")
    id("com.google.gms.google-services") version "4.4.4"
}
android {
    namespace = "com.nexopos.free.authdev"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.nexopos.free.authdev"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0-authdev"
    }
    signingConfigs {
        create("authDevelopment") {
            val keyPath = System.getenv("NEXO_AUTHDEV_KEYSTORE")
            if (!keyPath.isNullOrBlank()) {
                storeFile = file(keyPath)
                storePassword = System.getenv("NEXO_AUTHDEV_STORE_PASSWORD")
                keyAlias = System.getenv("NEXO_AUTHDEV_KEY_ALIAS")
                keyPassword = System.getenv("NEXO_AUTHDEV_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("debug") {
            if (!System.getenv("NEXO_AUTHDEV_KEYSTORE").isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("authDevelopment")
            }
        }
        getByName("release") {
            // Auth-only test module. No commercial distribution.
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
dependencies {
    implementation(platform("com.google.firebase:firebase-bom:35.3.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
}
