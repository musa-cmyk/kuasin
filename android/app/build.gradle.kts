import java.security.KeyStore
import javax.xml.parsers.DocumentBuilderFactory
import org.gradle.api.artifacts.component.ModuleComponentIdentifier
import org.gradle.maven.MavenModule
import org.gradle.maven.MavenPomArtifact
import org.w3c.dom.Element

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Kunci tetap dari GitHub Secrets, supaya setiap versi bisa dipasang menimpa versi sebelumnya.
val berkasKunci = System.getenv("KUASIN_KEYSTORE")?.let { file(it) }?.takeIf { it.exists() }
val sandiKunci: String? = System.getenv("KUASIN_KEY_PASS")

android {
    namespace = "com.musacmyk.kuasin"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.musacmyk.kuasin"
        minSdk = 26 // Android 8.0
        targetSdk = 35
        versionCode = providers.gradleProperty("buildNumber").getOrElse("1").toInt()
        versionName = "1.0." + providers.gradleProperty("buildNumber").getOrElse("0")
    }

    // Satu APK per jenis prosesor supaya berkasnya kecil, ditambah satu yang bisa dipasang di semua HP.
    splits {
        abi {
            isEnable = true
            reset()
            include("arm64-v8a", "armeabi-v7a", "x86_64")
            isUniversalApk = true
        }
    }

    signingConfigs {
        if (berkasKunci != null) create("tetap") {
            storeFile = berkasKunci
            storeType = "pkcs12"
            storePassword = sandiKunci
            keyPassword = sandiKunci
            // Nama kunci di dalam berkas berbeda-beda menurut alat pembuatnya: pakai yang pertama.
            keyAlias = KeyStore.getInstance("PKCS12").run {
                berkasKunci.inputStream().use { load(it, sandiKunci?.toCharArray()) }
                aliases().toList().first { isKeyEntry(it) }
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Tanpa kunci tetap, APK rilis dibiarkan tidak ditandatangani: tidak pernah memakai kunci debug.
            signingConfig = signingConfigs.findByName("tetap")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/aset"))
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.exifinterface:exifinterface:1.3.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.microsoft.onnxruntime:onnxruntime-android:1.31.1")
}

// ---------------------------------------------------------------- halaman web

/** Halaman sunting dan model kecil dari ../web, setelah `npm run build`. */
val salinWeb by tasks.registering(Sync::class) {
    val web = rootProject.file("../web")
    doFirst {
        check(File(web, "dist/bundle.js").exists()) { "Jalankan `npm ci && npm run build` di folder web dulu." }
    }
    into(layout.buildDirectory.dir("generated/aset"))
    from(web) {
        include("kuasin.html", "kuasin.css", "fonts/**", "images/**", "dist/**", "THIRD_PARTY_LICENSES.txt")
        // Model dijalankan oleh ONNX Runtime Android, jadi versi untuk peramban tidak ikut.
        exclude("dist/*.map", "dist/*.wasm", "dist/*.onnx")
        into("web")
    }
    from(File(web, "src/js/libs/ai/models")) {
        include("*.onnx")
        into("model")
    }
    from(layout.buildDirectory.file("generated/lisensi/lisensi-android.txt"))
    // Isinya dari repo ONNX Runtime versi yang sama. Ganti berkas ini kalau versinya dinaikkan.
    from(rootProject.file("lisensi/onnxruntime.txt"))
}

// ---------------------------------------------------------------- lisensi

/** Lisensi yang boleh ikut dalam aplikasi berlisensi GPL-3.0. Nama lain menghentikan build. */
fun lisensiBaku(nama: String): String? = when {
    nama.contains("Apache", true) && nama.contains("2") -> "Apache-2.0"
    nama.equals("MIT", true) || nama.contains("MIT License", true) -> "MIT"
    nama.contains("BSD", true) && nama.contains("3") -> "BSD-3-Clause"
    else -> null
}

val lisensiAndroid by tasks.registering {
    val hasil = layout.buildDirectory.file("generated/lisensi/lisensi-android.txt")
    outputs.file(hasil)
    outputs.upToDateWhen { false }
    doLast {
        fun pom(grup: String, modul: String, versi: String): Element? {
            val jawaban = project.dependencies.createArtifactResolutionQuery().forModule(grup, modul, versi)
                .withArtifacts(MavenModule::class, MavenPomArtifact::class).execute()
            val berkas = jawaban.resolvedComponents.flatMap { it.getArtifacts(MavenPomArtifact::class) }
                .filterIsInstance<org.gradle.api.artifacts.result.ResolvedArtifactResult>().firstOrNull()?.file ?: return null
            return DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(berkas).documentElement
        }
        fun Element.anak(nama: String): Element? {
            val semua = childNodes
            return (0 until semua.length).map { semua.item(it) }.filterIsInstance<Element>().firstOrNull { it.tagName == nama }
        }
        // Pustaka yang tidak menulis lisensinya sendiri mewarisinya dari POM induk (aturan Maven).
        fun namaLisensi(isi: Element?): String? {
            isi?.anak("licenses")?.getElementsByTagName("name")?.item(0)?.let { return it.textContent.trim() }
            val induk = isi?.anak("parent") ?: return null
            return namaLisensi(pom(induk.anak("groupId")!!.textContent, induk.anak("artifactId")!!.textContent, induk.anak("version")!!.textContent))
        }
        val masalah = mutableListOf<String>()
        val versiOrt = rootProject.file("lisensi/onnxruntime.txt").useLines { it.first() }
        val baris = configurations.getByName("releaseRuntimeClasspath").incoming.resolutionResult.allComponents
            .mapNotNull { it.id as? ModuleComponentIdentifier }
            .filter { it.module.endsWith("-bom").not() && it.module != "compose-bom" }
            .sortedBy { it.group + it.module }
            .map { id ->
                if (id.module == "onnxruntime-android" && !versiOrt.contains(" ${id.version} ")) masalah += "lisensi/onnxruntime.txt bukan untuk versi ${id.version}"
                val nama = namaLisensi(pom(id.group, id.module, id.version))
                val baku = nama?.let(::lisensiBaku)
                if (baku == null) masalah += "${id.group}:${id.module}:${id.version} (${nama ?: "tidak tertulis"})"
                "${id.group}:${id.module} ${id.version} · ${baku ?: "?"}"
            }
        if (masalah.isNotEmpty()) throw GradleException("Lisensi belum disetujui:\n" + masalah.joinToString("\n"))
        hasil.get().asFile.apply {
            parentFile.mkdirs()
            writeText("Pustaka Android\n\n" + baris.joinToString("\n") + "\n")
        }
        println("${baris.size} pustaka Android, semua lisensinya disetujui")
    }
}

salinWeb { dependsOn(lisensiAndroid) }
tasks.named("preBuild") { dependsOn(salinWeb) }
