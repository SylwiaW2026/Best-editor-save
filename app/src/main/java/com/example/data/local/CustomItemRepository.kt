package com.example.data.local

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.io.File

/**
 * Local dictionary of user-provided names for mod items whose base id is not
 * present in [com.example.data.model.ItemArmory].
 *
 * Entries are keyed by the save's base item id (idx) and persisted to
 * `custom_items.json` in the app's files directory.
 */
class CustomItemRepository(private val storageFile: File) {

    private val names = linkedMapOf<Int, String>()

    init {
        load()
    }

    /** @return the custom name for [id], or null when the dictionary has no entry. */
    fun getCustomName(id: Int): String? = names[id]

    /** Adds or replaces one entry. An empty [name] removes it. */
    fun setCustomName(id: Int, name: String) {
        if (id < 0) return
        val trimmed = name.trim()
        if (trimmed.isEmpty()) names.remove(id) else names[id] = trimmed
        persist()
    }

    /** Snapshot of the whole dictionary (id -> name). */
    fun allNames(): Map<Int, String> = names.toMap()

    /** Stable, human-editable JSON object: `{"126": "Orła Cień", ...}`. */
    fun exportToJson(): String {
        val entries = names.toSortedMap()
        if (entries.isEmpty()) return "{}"
        return entries.entries.joinToString(
            prefix = "{\n",
            postfix = "\n}",
            separator = ",\n",
        ) { (id, name) ->
            "  \"$id\": ${JSONObject.quote(name)}"
        }
    }

    /**
     * Merges entries from [json] into the dictionary and persists the result.
     *
     * Accepted shapes:
     *  - `{"126": "Orła Cień"}`
     *  - `[{"id": 126, "name": "Orła Cień"}]`
     *  - `[[126, "Orła Cień"]]`
     *  - `{"items": [...]}` with any of the array shapes above
     */
    fun importFromJson(json: String) {
        val parsed = parseNames(json)
        require(parsed.isNotEmpty()) { "No item entries found in the dictionary file." }
        names.putAll(parsed)
        persist()
    }

    private fun parseNames(json: String): Map<Int, String> {
        val root: Any = JSONTokener(json).nextValue()
        val result = mutableMapOf<Int, String>()

        fun put(id: Int?, name: String?) {
            if (id == null || id < 0 || name == null) return
            val trimmed = name.trim()
            if (trimmed.isNotEmpty()) result[id] = trimmed
        }

        fun putArray(array: JSONArray) {
            for (i in 0 until array.length()) {
                when (val entry = array.opt(i)) {
                    is JSONObject -> put(
                        entry.optInt("id", entry.optInt("itemId", entry.optInt("idx", -1)))
                            .takeIf { it >= 0 },
                        entry.optString("name", entry.optString("value", "")),
                    )
                    is JSONArray -> put(
                        entry.optInt(0, -1).takeIf { it >= 0 },
                        entry.optString(1, ""),
                    )
                    else -> Unit
                }
            }
        }

        when (root) {
            is JSONObject -> {
                val items = root.optJSONArray("items")
                if (items != null) {
                    putArray(items)
                } else {
                    for (key in root.keys()) {
                        put(key.trim().toIntOrNull(), root.optString(key, ""))
                    }
                }
            }
            is JSONArray -> putArray(root)
        }
        return result
    }

    private fun load() {
        if (!storageFile.isFile) return
        runCatching {
            names.clear()
            names.putAll(parseNames(storageFile.readText()))
        }.onFailure {
            Log.w("CustomItemRepository", "Could not read ${storageFile.name}: ${it.message}")
        }
    }

    private fun persist() {
        runCatching {
            storageFile.parentFile?.mkdirs()
            storageFile.writeText(exportToJson())
        }.onFailure {
            Log.e("CustomItemRepository", "Could not write ${storageFile.name}: ${it.message}")
            throw it
        }
    }

    companion object {
        const val STORAGE_FILE_NAME = "custom_items.json"

        @Volatile
        private var instance: CustomItemRepository? = null

        /** Returns the process-wide dictionary, creating it on first use. */
        fun get(context: Context): CustomItemRepository =
            instance ?: synchronized(this) {
                instance ?: CustomItemRepository(
                    File(context.applicationContext.filesDir, STORAGE_FILE_NAME)
                ).also { instance = it }
            }

        /** Current instance, or null when the app UI has not initialized it yet. */
        fun peek(): CustomItemRepository? = instance
    }
}
