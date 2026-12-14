package com.example.data.local

import com.example.data.model.GameMod

/** The four TSV tables that make up one mod's item data. */
data class ModDataFileSet(
    val items: String?,
    val uniques: String?,
    val prefixes: String?,
    val suffixes: String?,
)

/**
 * Result of [ModDataFileSelection.select]: the files to parse, whether the
 * mod-specific ones were missing (and DevilutionX tables had to be used
 * instead) and human readable problems for `loadErrors`.
 */
data class ModDataFileSelection(
    val files: ModDataFileSet,
    val fellBackToDevilutionX: Boolean,
    val problems: List<String>,
)

/**
 * Pure file-name selection for `assets/mod_data`, so the per-mod choice can be
 * tested without Android.
 *
 * Every mod ships its tables under its own prefix (`MiddleEarth_*`,
 * `VKDMod_*`); the vanilla games share the DevilutionX tables.
 */
object ModDataFileSelection {

    const val DEVILUTIONX_PREFIX = "DevilutionX"
    const val MIDDLE_EARTH_PREFIX = "MiddleEarth"
    const val VKD_PREFIX = "VKDMod"

    /** File-name prefix holding [mod]'s tables. */
    fun prefixFor(mod: GameMod): String = when (mod) {
        GameMod.MIDDLE_EARTH -> MIDDLE_EARTH_PREFIX
        GameMod.VKD_MOD -> VKD_PREFIX
        GameMod.VANILLA_DIABLO, GameMod.HELLFIRE -> DEVILUTIONX_PREFIX
    }

    /** Available TSV names of assets/mod_data (any order). */
    fun select(files: List<String>, mod: GameMod): ModDataFileSelection {
        val devilutionX = devilutionXSet(files)
        val prefix = prefixFor(mod)
        // Vanilla and Hellfire are served by the DevilutionX tables directly.
        if (prefix == DEVILUTIONX_PREFIX) {
            return ModDataFileSelection(
                files = devilutionX,
                fellBackToDevilutionX = false,
                problems = emptyList(),
            )
        }

        val modSet = ModDataFileSet(
            items = pick(files, prefix, ::isItemFile),
            uniques = pick(files, prefix, ::isUniqueFile),
            prefixes = pick(files, prefix, ::isPrefixFile),
            suffixes = pick(files, prefix, ::isSuffixFile),
        )
        val missing = buildList {
            if (modSet.items == null) add("items")
            if (modSet.uniques == null) add("uniques")
            if (modSet.prefixes == null) add("prefixes")
            if (modSet.suffixes == null) add("suffixes")
        }
        return ModDataFileSelection(
            files = ModDataFileSet(
                items = modSet.items ?: devilutionX.items,
                uniques = modSet.uniques ?: devilutionX.uniques,
                prefixes = modSet.prefixes ?: devilutionX.prefixes,
                suffixes = modSet.suffixes ?: devilutionX.suffixes,
            ),
            fellBackToDevilutionX = missing.isNotEmpty(),
            problems = if (missing.isEmpty()) emptyList() else listOf(
                "${prefix}_* tables missing for ${mod.displayName} " +
                    "(${missing.joinToString(", ")}); using $DEVILUTIONX_PREFIX tables instead",
            ),
        )
    }

    // ------------------------------------------------------------ vanilla set

    /** DevilutionX tables, keeping the legacy exact names (`items.tsv`, ...). */
    private fun devilutionXSet(files: List<String>): ModDataFileSet {
        val lower = files.associateBy { it.lowercase() }
        return ModDataFileSet(
            items = lower["items.tsv"]
                ?: pick(files, DEVILUTIONX_PREFIX, ::isItemFile)
                ?: files.firstOrNull(::isItemFile),
            uniques = lower["uniqueitems.tsv"]
                ?: pick(files, DEVILUTIONX_PREFIX, ::isUniqueFile)
                ?: files.firstOrNull(::isUniqueFile),
            prefixes = pick(files, DEVILUTIONX_PREFIX, ::isPrefixFile)
                ?: files.firstOrNull(::isPrefixFile),
            suffixes = pick(files, DEVILUTIONX_PREFIX, ::isSuffixFile)
                ?: files.firstOrNull(::isSuffixFile),
        )
    }

    private fun pick(
        files: List<String>,
        prefix: String,
        predicate: (String) -> Boolean,
    ): String? = files.firstOrNull { predicate(it) && it.startsWith(prefix, ignoreCase = true) }

    // ------------------------------------------------------------ categories

    private fun isItemFile(name: String): Boolean {
        val n = name.lowercase()
        return (n.contains("itemdat") || n.contains("items")) &&
            !n.contains("unique") && !n.contains("prefix") && !n.contains("suffix")
    }

    private fun isUniqueFile(name: String): Boolean = name.lowercase().contains("unique")

    private fun isPrefixFile(name: String): Boolean = name.lowercase().contains("prefix")

    private fun isSuffixFile(name: String): Boolean = name.lowercase().contains("suffix")
}
