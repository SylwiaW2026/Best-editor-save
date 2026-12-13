package com.example.data.parser

object SaveConstants {
    const val HP_MANA_SCALE_FACTOR = 64
    const val TEMP_FILE_PREFIX = "d1-native-import-"
    const val MULTIPLAYER_PREFIX = "multi_"
    const val HELLFIRE_EXTENSION = "hsv"
    const val STANDARD_EXTENSION = "sv"

    /**
     * Classic Diablo item id -> Hellfire save id (oils + Scroll of Search).
     * Mirrors DevilutionX RemapItemIdxFromDiablo.
     */
    fun toSaveItemIndex(classicIdx: Int, hellfire: Boolean): Int {
        if (!hellfire) return classicIdx
        var id = classicIdx
        if (id >= 156) id += 5
        if (id >= 88) id += 1
        if (id >= 83) id += 4
        return id
    }

    /**
     * Hellfire save id -> classic Diablo item id. Hellfire-only rows keep their id
     * because they have no classic equivalent. Mirrors RemapItemIdxToDiablo.
     */
    fun fromSaveItemIndex(saveIdx: Int, hellfire: Boolean): Int {
        if (!hellfire) return saveIdx
        if (isHellfireOnlyIndex(saveIdx)) return saveIdx
        var id = saveIdx
        if (id >= 93) id -= 1
        if (id >= 87) id -= 4
        return id
    }

    /** Rows that exist only in the expanded (Hellfire) item table. */
    fun isHellfireOnlyIndex(saveIdx: Int): Boolean =
        saveIdx in 83..86 || saveIdx == 92 || saveIdx >= 161
}
