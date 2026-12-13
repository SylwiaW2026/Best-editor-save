package com.example.data.local

import android.util.Log

/**
 * Finds an `iSeed` / `iCreateInfo` / `dwBuff` triple that makes the game
 * recreate a specific unique item from the classic 19-byte ItemPack.
 *
 * The game does not store the unique id in the save: on load it re-runs
 * `GetItemAttrs -> GetItemBLevel -> CheckUnique` for the base item. With
 * `CF_UNIQUE | CF_UPER15` the unique roll has a 15% chance, so we brute-force
 * seeds until that roll passes.
 *
 * Unique selection itself is deterministic:
 *  - classic engines pick the *last* valid unique for the base at that level,
 *  - modern engines additionally honor `uidOffset` from `dwBuff` (CF_UIDOFFSET),
 *    which lets us select any of the first 16 valid uniques.
 */
object ItemSeedGenerator {

    private const val CF_UNIQUE = 0x200
    private const val CF_UPER15 = 0x80
    private const val CF_LEVEL_MASK = 0x3F
    private const val MAX_SEED_SEARCH = 200_000

    data class Result(
        /** Base item id (idx) to write. */
        val itemId: Int,
        val iSeed: Int,
        val iCreateInfo: Int,
        val dwBuff: Int,
        val uniqueName: String,
        /** Quest uniques are their own item type and store the uid in iSeed. */
        val questUnique: Boolean,
        /** True when the engine must support CF_UIDOFFSET for this unique. */
        val requiresUidOffset: Boolean,
    )

    private val cache = mutableMapOf<String, Result?>()

    fun generate(repo: ModDataRepository, uniqueName: String): Result? {
        val key = uniqueName.trim().lowercase()
        if (cache.containsKey(key)) return cache[key]
        val result = runCatching { generateUncached(repo, uniqueName) }.getOrNull()
        cache[key] = result
        Log.d(
            "ItemSeedGenerator",
            "$uniqueName -> " + if (result == null) "no seed"
            else "idx=${result.itemId} seed=${result.iSeed} " +
                "createInfo=0x${result.iCreateInfo.toString(16)} " +
                "uidOffset=${result.requiresUidOffset} quest=${result.questUnique}",
        )
        return result
    }

    fun clearCache() = cache.clear()

    private fun generateUncached(repo: ModDataRepository, uniqueName: String): Result? {
        val unique = repo.findUniqueItemByName(uniqueName) ?: return null
        val baseId = repo.baseItemIdForUniqueToken(unique.baseItem) ?: return null
        val base = repo.item(baseId) ?: return null

        // Quest uniques have their own item type (IMISC_UNIQUE) and expect the
        // unique index in iSeed; no RNG search is needed.
        if (base.miscId.equals("UNIQUE", ignoreCase = true)) {
            val level = unique.minLevel.coerceIn(1, CF_LEVEL_MASK)
            return Result(
                itemId = baseId,
                iSeed = unique.id,
                iCreateInfo = CF_UNIQUE or CF_UPER15 or (level and CF_LEVEL_MASK),
                dwBuff = 0,
                uniqueName = unique.name,
                questUnique = true,
                requiresUidOffset = false,
            )
        }

        val token = base.uniqueBaseItem
        if (token.isBlank() || token.equals("NONE", ignoreCase = true)) return null

        // Prefer a check level where the wanted unique is the last valid one:
        // that works on classic and modern engines alike (uidOffset = 0).
        val windowLevel = (maxOf(unique.minLevel, 4)..CF_LEVEL_MASK).firstOrNull { level ->
            repo.uniqueItemsForToken(token, level).lastOrNull()?.id == unique.id
        }

        val effectiveLevel: Int
        var uidOffset = 0
        if (windowLevel != null) {
            effectiveLevel = windowLevel
        } else {
            // Fall back to uidOffset, available in modern DevilutionX.
            val valid = repo.uniqueItemsForToken(token, CF_LEVEL_MASK)
            val index = valid.indexOfFirst { it.id == unique.id }
            if (index < 0) return null
            uidOffset = valid.size - 1 - index
            if (uidOffset !in 0..15) return null
            effectiveLevel = CF_LEVEL_MASK
        }

        val createLevel = (effectiveLevel - 4).coerceIn(0, CF_LEVEL_MASK)
        val acRange = base.maxArmor - base.minArmor + 1
        val seed = findSeed(createLevel, acRange) ?: return null

        return Result(
            itemId = baseId,
            iSeed = seed,
            iCreateInfo = CF_UNIQUE or CF_UPER15 or (createLevel and CF_LEVEL_MASK),
            dwBuff = (uidOffset shl 1) and 0x1E, // CF_UIDOFFSET
            uniqueName = unique.name,
            questUnique = false,
            requiresUidOffset = uidOffset != 0,
        )
    }

    private fun findSeed(level: Int, acRange: Int): Int? {
        for (seed in 1..MAX_SEED_SEARCH) {
            if (rollsPass(seed, level, acRange)) return seed
        }
        return null
    }

    /**
     * Mirrors `GetItemAttrs` (one AC roll) + `GetItemBLevel` (up to two rolls)
     * + the `CheckUnique` roll (`GenerateRnd(100) <= uper`), uper = 15.
     */
    private fun rollsPass(seed: Int, level: Int, acRange: Int): Boolean {
        val rng = ClassicRng(seed)
        if (acRange > 0) rng.random(acRange)
        val first = rng.random(100) <= 10
        if (!first) rng.random(100) // second GetItemBLevel roll, short-circuited by ||
        return rng.random(100) <= 15
    }

    /** Borland C/C++ LCG used by Diablo 1 and DevilutionX for gameplay RNG. */
    private class ClassicRng(seed: Int) {
        private var state = seed

        private fun next(): Int {
            state = state * 0x015A4E35 + 1
            return if (state < 0) -state else state
        }

        fun random(v: Int): Int {
            if (v <= 0) return 0
            val value = next()
            return if (v <= 0xFFFF) (value shr 16) % v else value % v
        }
    }
}
