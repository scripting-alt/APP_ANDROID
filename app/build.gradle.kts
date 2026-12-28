plugins {
    id("com.android.application")
}

val buildVersionCode = (System.getenv("VERSION_CODE") ?: "16").toInt()
val buildVersionName = System.getenv("VERSION_NAME") ?: "1.0.16"

android {
    namespace = "com.climapro.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.climapro.app"
        minSdk = 26
        targetSdk = 34
        versionCode = buildVersionCode
        versionName = buildVersionName
        buildConfigField("String", "REPO_OWNER", "\"scripting-alt\"")
        buildConfigField("String", "REPO_NAME", "\"APP_ANDROID\"")
    }

    signingConfigs {
        create("release") {
            val ks = file("climapro.keystore")
            if (ks.exists()) {
                storeFile = ks
                storePassword = System.getenv("KEYSTORE_PASSWORD") ?: "climapro123"
                keyAlias = System.getenv("KEY_ALIAS") ?: "climapro"
                keyPassword = System.getenv("KEY_PASSWORD") ?: "climapro123"
            }
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            val ks = file("climapro.keystore")
            if (ks.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
            val ks = file("climapro.keystore")
            if (ks.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    tasks.withType<JavaCompile>().configureEach {
        options.encoding = "UTF-8"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.core:core:1.13.1")
    implementation("androidx.webkit:webkit:1.11.0")

    // Fix duplicate Kotlin stdlib classes (stdlib 1.8+ already includes jdk7/jdk8)
    implementation(platform("org.jetbrains.kotlin:kotlin-bom:1.8.22"))
    constraints {
        implementation("org.jetbrains.kotlin:kotlin-stdlib:1.8.22")
        implementation("org.jetbrains.kotlin:kotlin-stdlib-jdk7:1.8.22")
        implementation("org.jetbrains.kotlin:kotlin-stdlib-jdk8:1.8.22")
    }
}

configurations.all {
    resolutionStrategy {
        force(
            "org.jetbrains.kotlin:kotlin-stdlib:1.8.22",
            "org.jetbrains.kotlin:kotlin-stdlib-jdk7:1.8.22",
            "org.jetbrains.kotlin:kotlin-stdlib-jdk8:1.8.22"
        )
    }
}
