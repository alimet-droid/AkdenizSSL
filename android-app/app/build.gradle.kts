import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystoreProps = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun signingProp(propKey: String, envKey: String): String {
    return (keystoreProps.getProperty(propKey) ?: System.getenv(envKey) ?: "").trim()
}

val releaseStoreFilePath = signingProp("storeFile", "PLAY_KEYSTORE_PATH")
val releaseStorePassword = signingProp("storePassword", "PLAY_KEYSTORE_PASSWORD")
val releaseKeyAlias = signingProp("keyAlias", "PLAY_KEY_ALIAS")
val releaseKeyPassword = signingProp("keyPassword", "PLAY_KEY_PASSWORD")

val releaseStoreFile = if (releaseStoreFilePath.isNotEmpty()) {
    val candidate = file(releaseStoreFilePath)
    if (candidate.exists()) candidate else rootProject.file(releaseStoreFilePath)
} else {
    null
}

val hasReleaseSigning = releaseStoreFile != null &&
    releaseStoreFile.exists() &&
    releaseStorePassword.isNotEmpty() &&
    releaseKeyAlias.isNotEmpty() &&
    releaseKeyPassword.isNotEmpty()

val appIdProp = (project.findProperty("applicationId") as? String)?.trim().orEmpty()
    .ifEmpty { "com.fortiquick.android" }
val versionCodeProp = (project.findProperty("versionCode") as? String)?.trim()?.toIntOrNull() ?: 1
val versionNameProp = (project.findProperty("versionName") as? String)?.trim().orEmpty()
    .ifEmpty { "1.0.0" }

android {
    namespace = "com.fortiquick.android"
    compileSdk = 35

    defaultConfig {
        applicationId = appIdProp
        minSdk = 26
        targetSdk = 35
        versionCode = versionCodeProp
        versionName = versionNameProp
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = releaseStoreFile
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
                enableV4Signing = true
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        debug {
            isMinifyEnabled = false
        }
    }

    bundle {
        language {
            enableSplit = false
        }
        density {
            enableSplit = true
        }
        abi {
            enableSplit = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
