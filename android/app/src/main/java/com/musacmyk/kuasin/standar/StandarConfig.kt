package com.musacmyk.kuasin.standar

/** Semua yang khusus aplikasi untuk fitur standar (lonceng, dukungan, atribusi). */
object StandarConfig {
    const val APP_ID = "kuasin"
    const val APP_NAME = "Kuasin"
    const val OWNER = "musa-cmyk"
    const val REPO = "kuasin"

    // Atribusi: satu-satunya sumber tulisan pembuat (juga diwajibkan NOTICE, GPL-3.0 pasal 7b).
    const val AUTHOR = "musa-cmyk"
    const val BRAND = "Ruang Digital"
    const val BRAND_URL = "https://ruangdigital-id.vercel.app/"
    const val BYLINE = "by $AUTHOR · $BRAND"

    const val REPO_URL = "https://github.com/$OWNER/$REPO"
    const val LICENSE_URL = "$REPO_URL/blob/main/LICENSE"
    const val NOTICE_URL = "$REPO_URL/blob/main/NOTICE"
    const val RELEASES_URL = "$REPO_URL/releases/latest"
    const val ISSUES_URL = "$REPO_URL/issues"
    const val MINIPAINT_URL = "https://github.com/viliusle/miniPaint"
    const val INFO_URL = "https://raw.githubusercontent.com/$OWNER/$REPO/main/meta/info.json"
    const val RELEASES_API = "https://api.github.com/repos/$OWNER/$REPO/releases/latest"

    /** Paling sering sekali per 6 jam; "Periksa sekarang" selalu memeriksa. */
    const val CHECK_INTERVAL_MS = 6 * 3600_000L
    const val TIMEOUT_MS = 8_000

    const val DEFAULT_SAWERIA = "https://saweria.co/pixeldev"
    const val DEFAULT_DONATION_MESSAGE =
        "Kuasin gratis, tanpa iklan, dan open source. Kalau aplikasi ini membantu, dukung pengembangannya " +
            "supaya bisa terus diperbaiki dan diperbarui."

    /** Ajakan lembut muncul sekali setelah sekian foto berhasil disimpan. */
    const val NUDGE_AFTER = 10
    const val NUDGE_LATER_DAYS = 30
}
