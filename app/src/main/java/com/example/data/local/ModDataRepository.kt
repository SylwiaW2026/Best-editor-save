package com.example.data.local

import android.content.Context
import android.content.res.AssetManager
import android.util.Log
import com.example.data.model.EquipSlot

/** One row of `items.tsv` / `itemdat.tsv`. */
data class ModItemData(
    /** Classic Diablo id used by saves (0..156), or -1 for Hellfire-only rows. */
    val id: Int,
    /** Row index in the TSV (Hellfire/expanded item table order). */
    val tableIndex: Int,
    /** Original `id` column (e.g. `IDI_GOLD`), empty for plain rows. */
    val legacyId: String,
    val name: String,
    val shortName: String,
    val itemType: String,
    val equipType: String,
    val uniqueBaseItem: String,
    val minMonsterLevel: Int,
    val durability: Int,
    val minDamage: Int,
    val maxDamage: Int,
    val minArmor: Int,
    val maxArmor: Int,
    val minStrength: Int,
    val minMagic: Int,
    val minDexterity: Int,
    val value: Int,
) {
    /** Best guess for the equipment slot, based on the TSV columns. */
    val defaultSlot: EquipSlot?
        get() = when {
            name.contains("Shield", ignoreCase = true) ||
                name.contains("Buckler", ignoreCase = true) -> EquipSlot.RIGHT_HAND
            equipType.equals("Helm", ignoreCase = true) -> EquipSlot.HEAD
            equipType.equals("Armor", ignoreCase = true) -> EquipSlot.TORSO
            equipType.equals("Ring", ignoreCase = true) -> EquipSlot.LEFT_RING
            equipType.equals("Amulet", ignoreCase = true) -> EquipSlot.NECK
            equipType.equals("One-handed", ignoreCase = true) ||
                equipType.equals("Two-handed", ignoreCase = true) -> EquipSlot.LEFT_HAND
            else -> null
        }
}

/** One row of `uniqueitems.tsv` / `unique_itemdat.tsv`. */
data class ModUniqueItemData(
    /** Row index in the unique table (matches DevilutionX `UITEM_*` order). */
    val id: Int,
    val name: String,
    /** Base type token from the `uniqueBaseItem` column (e.g. `GREATSWR`). */
    val baseItem: String,
    val minLevel: Int,
    val value: Int,
)

/**
 * Loads the original Diablo/Hellfire (later: mod) item tables from
 * `assets/mod_data`. Files are discovered by name, so replacing the TSVs with
 * VKD/ME versions in the same folder is enough.
 */
class ModDataRepository private constructor(
    private val assets: AssetManager,
) {
    private val itemsByClassicId = mutableMapOf<Int, ModItemData>()
    private val itemsByTableIndex = mutableMapOf<Int, ModItemData>()
    private val uniqueById = mutableMapOf<Int, ModUniqueItemData>()

    /** Non-fatal parsing problems, useful in logcat. */
    val loadErrors: List<String> get() = errors.toList()
    private val errors = mutableListOf<String>()

    init {
        load()
    }

    // ---------------------------------------------------------------- lookups

    /** Item by classic save id, falling back to the expanded table row index. */
    fun item(id: Int): ModItemData? = itemsByClassicId[id] ?: itemsByTableIndex[id]

    /** Item by its exact row index in the TSV (Hellfire/expanded order). */
    fun itemByTableIndex(index: Int): ModItemData? = itemsByTableIndex[index]

    /** Item by classic Diablo id. */
    fun itemByClassicId(id: Int): ModItemData? = itemsByClassicId[id]

    fun itemName(id: Int): String? = item(id)?.name

    fun uniqueItem(id: Int): ModUniqueItemData? = uniqueById[id]

    fun findUniqueItemByName(name: String): ModUniqueItemData? {
        val needle = name.trim()
        if (needle.isEmpty()) return null
        return uniqueById.values.firstOrNull { it.name.equals(needle, ignoreCase = true) }
            ?: uniqueById.values.firstOrNull { it.name.contains(needle, ignoreCase = true) }
    }

    fun allItems(): Collection<ModItemData> = itemsByTableIndex.values

    fun allUniqueItems(): Collection<ModUniqueItemData> = uniqueById.values

    val hasItems: Boolean get() = itemsByTableIndex.isNotEmpty()
    val hasUniqueItems: Boolean get() = uniqueById.isNotEmpty()

    // ---------------------------------------------------------------- loading

    private fun load() {
        val files = runCatching { assets.list(ASSET_DIR)?.toList().orEmpty() }
            .getOrElse {
                errors += "Cannot list assets/$ASSET_DIR: ${it.message}"
                emptyList()
            }

        val itemFile = pickItemFile(files)
        val uniqueFile = pickUniqueFile(files)

        if (itemFile == null) errors += "No items TSV found in assets/$ASSET_DIR"
        else parseItems(itemFile)

        if (uniqueFile == null) errors += "No unique items TSV found in assets/$ASSET_DIR"
        else parseUniqueItems(uniqueFile)

        Log.d(
            TAG,
            "Loaded ${itemsByTableIndex.size} items, ${uniqueById.size} uniques" +
                if (errors.isEmpty()) "" else ", errors: ${errors.joinToString("; ")}",
        )
    }

    private fun pickItemFile(files: List<String>): String? {
        val lower = files.associateBy { it.lowercase() }
        lower["items.tsv"]?.let { return it }
        return files
            .filter {
                val n = it.lowercase()
                (n.contains("itemdat") || n.contains("items")) &&
                    !n.contains("unique") && !n.contains("prefix") && !n.contains("suffix")
            }
            .sortedWith(preferDevilutionX())
            .firstOrNull()
    }

    private fun pickUniqueFile(files: List<String>): String? {
        val lower = files.associateBy { it.lowercase() }
        lower["uniqueitems.tsv"]?.let { return it }
        return files
            .filter { it.lowercase().contains("unique") }
            .sortedWith(preferDevilutionX())
            .firstOrNull()
    }

    private fun preferDevilutionX(): Comparator<String> = compareBy {
        if (it.startsWith("devilutionx", ignoreCase = true)) 0 else 1
    }

    private fun readAsset(name: String): String? = runCatching {
        assets.open("$ASSET_DIR/$name").bufferedReader().use { it.readText() }
    }.getOrElse {
        errors += "Cannot read $name: ${it.message}"
        null
    }

    private fun parseItems(fileName: String) {
        val text = readAsset(fileName) ?: return
        val rows = readRows(text)
        if (rows.isEmpty()) {
            errors += "$fileName is empty"
            return
        }
        val header = rows.first()
        val nameCol = header.indexOfColumn("name")
        if (nameCol < 0) {
            errors += "$fileName has no 'name' column"
            return
        }
        val idCol = header.indexOfColumn("id")
        val shortCol = header.indexOfColumn("shortname")
        val itemTypeCol = header.indexOfColumn("itemtype")
        val equipCol = header.indexOfColumn("equiptype")
        val uniqueBaseCol = header.indexOfColumn("uniquebaseitem")
        val minMlvlCol = header.indexOfColumn("minmonsterlevel")
        val durCol = header.indexOfColumn("durability")
        val minDamCol = header.indexOfColumn("mindamage")
        val maxDamCol = header.indexOfColumn("maxdamage")
        val minArmorCol = header.indexOfColumn("minarmor")
        val maxArmorCol = header.indexOfColumn("maxarmor")
        val minStrCol = header.indexOfColumn("minstrength")
        val minMagCol = header.indexOfColumn("minmagic")
        val minDexCol = header.indexOfColumn("mindexterity")
        val valueCol = header.indexOfColumn("value")

        // Expanded (Hellfire) tables contain these rows; classic tables do not.
        val rawNames = rows.drop(1).mapNotNull { it.getOrNull(nameCol)?.trim() }
        val expandedTable = rawNames.any { it.equals("Scroll of Search", true) } ||
            rawNames.any { it.equals("Oil of Sharpness", true) }

        for (index in 1 until rows.size) {
            val row = rows[index]
            val name = row.getOrNull(nameCol)?.trim().orEmpty()
            if (name.isEmpty()) continue
            val tableIndex = index - 1
            val classicId = if (expandedTable) toClassicId(tableIndex) else tableIndex
            val item = ModItemData(
                id = classicId,
                tableIndex = tableIndex,
                legacyId = row.getOrNull(idCol)?.trim().orEmpty(),
                name = name,
                shortName = row.getOrNull(shortCol)?.trim().orEmpty(),
                itemType = row.getOrNull(itemTypeCol)?.trim().orEmpty(),
                equipType = row.getOrNull(equipCol)?.trim().orEmpty(),
                uniqueBaseItem = row.getOrNull(uniqueBaseCol)?.trim().orEmpty(),
                minMonsterLevel = row.intAt(minMlvlCol),
                durability = row.intAt(durCol),
                minDamage = row.intAt(minDamCol),
                maxDamage = row.intAt(maxDamCol),
                minArmor = row.intAt(minArmorCol),
                maxArmor = row.intAt(maxArmorCol),
                minStrength = row.intAt(minStrCol),
                minMagic = row.intAt(minMagCol),
                minDexterity = row.intAt(minDexCol),
                value = row.intAt(valueCol),
            )
            itemsByTableIndex[tableIndex] = item
            if (classicId >= 0) itemsByClassicId[classicId] = item
        }
    }

    private fun parseUniqueItems(fileName: String) {
        val text = readAsset(fileName) ?: return
        val rows = readRows(text)
        if (rows.isEmpty()) {
            errors += "$fileName is empty"
            return
        }
        val header = rows.first()
        val nameCol = header.indexOfColumn("name")
        if (nameCol < 0) {
            errors += "$fileName has no 'name' column"
            return
        }
        val baseCol = header.indexOfColumn("uniquebaseitem")
        val minLevelCol = header.indexOfColumn("minlevel")
        val valueCol = header.indexOfColumn("value")

        for (index in 1 until rows.size) {
            val row = rows[index]
            val name = row.getOrNull(nameCol)?.trim().orEmpty()
            if (name.isEmpty()) continue
            val uniqueId = index - 1
            uniqueById[uniqueId] = ModUniqueItemData(
                id = uniqueId,
                name = name,
                baseItem = row.getOrNull(baseCol)?.trim().orEmpty(),
                minLevel = row.intAt(minLevelCol),
                value = row.intAt(valueCol),
            )
        }
    }

    /** Expands CRLF/BOM and splits on tabs, falling back to semicolons. */
    private fun readRows(text: String): List<List<String>> {
        val clean = text.removePrefix("\uFEFF")
        val lines = clean.split('\n').filter { it.isNotBlank() }
        if (lines.isEmpty()) return emptyList()
        val separator = if (lines.first().contains('\t')) '\t' else ';'
        return lines.map { line ->
            line.trimEnd('\r').split(separator).map { cell -> cell.trim() }
        }
    }

    private fun List<String>.indexOfColumn(column: String): Int =
        indexOfFirst { it.equals(column, ignoreCase = true) }

    private fun List<String>.intAt(index: Int): Int =
        if (index < 0) 0 else getOrNull(index)?.toIntOrNull() ?: 0

    /** Mirrors DevilutionX RemapItemIdxToDiablo (expanded table -> classic id). */
    private fun toClassicId(tableIndex: Int): Int {
        if (tableIndex in 83..86 || tableIndex == 92 || tableIndex >= 161) return -1
        var id = tableIndex
        if (id >= 93) id -= 1
        if (id >= 87) id -= 4
        return id
    }

    companion object {
        private const val ASSET_DIR = "mod_data"
        private const val TAG = "ModDataRepository"

        @Volatile
        private var instance: ModDataRepository? = null

        fun get(context: Context): ModDataRepository =
            instance ?: synchronized(this) {
                instance ?: ModDataRepository(context.applicationContext.assets).also { instance = it }
            }

        fun peek(): ModDataRepository? = instance
    }
}
