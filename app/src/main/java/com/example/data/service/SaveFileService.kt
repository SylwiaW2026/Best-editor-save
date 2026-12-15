package com.example.data.service

import android.util.Log
import com.example.data.model.DiabloItem
import com.example.data.model.EquipSlot
import com.example.data.model.HeroCharacter
import com.example.data.model.ItemQuality
import com.example.data.parser.MpqHeaderInfo
import com.example.data.parser.MpqTool
import com.example.data.parser.NativeSaveBridge
import com.example.data.parser.SaveConstants
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.random.Random

/**
 * Service for handling DevilutionX save file I/O operations.
 * Acts as a clean interface between the ViewModel and parsing utilities.
 */
class SaveFileService {

    private fun ByteArray.toHexString(): String =
        joinToString(separator = "") { "%02X".format(it.toInt() and 0xFF) }

    /** True when the item fields still match the raw ItemPack read from the save. */
    private fun rawItemMatches(raw: ByteArray, item: DiabloItem, hellfire: Boolean): Boolean {
        val expectedQuality = when (item.quality) {
            ItemQuality.NORMAL -> 0
            ItemQuality.MAGIC -> 1
            ItemQuality.UNIQUE -> 2
        }
        return raw[0].toInt() == (item.iSeed and 0xFF) &&
            raw[1].toInt() == ((item.iSeed shr 8) and 0xFF) &&
            raw[2].toInt() == ((item.iSeed shr 16) and 0xFF) &&
            raw[3].toInt() == ((item.iSeed shr 24) and 0xFF) &&
            ((raw[4].toInt() and 0xFF) or ((raw[5].toInt() and 0xFF) shl 8)) == item.iCreateInfo &&
            (((raw[6].toInt() and 0xFF) or ((raw[7].toInt() and 0xFF) shl 8)) ==
                (if (item.saveItemIndex >= 0) item.saveItemIndex
                else SaveConstants.toSaveItemIndex(item.baseItemId, hellfire))) &&
            (((raw[8].toInt() and 0xFF) shr 1) and 0x3) == expectedQuality &&
            (raw[9].toInt() and 0xFF) == item.durability &&
            (raw[10].toInt() and 0xFF) == item.maxDurability &&
            (raw[11].toInt() and 0xFF) == item.charges &&
            (raw[12].toInt() and 0xFF) == item.maxCharges &&
            ((raw[13].toInt() and 0xFF) or ((raw[14].toInt() and 0xFF) shl 8)) == item.wValue &&
            raw[15].toInt() == (item.dwBuff and 0xFF) &&
            raw[16].toInt() == ((item.dwBuff shr 8) and 0xFF) &&
            raw[17].toInt() == ((item.dwBuff shr 16) and 0xFF) &&
            raw[18].toInt() == ((item.dwBuff shr 24) and 0xFF)
    }

    /**
     * Uses the native PlayerPack writer on a staged copy of the imported MPQ.
     * Only fields supported by NativeSaveBridge.patchField are patched; every
     * other byte (including unknown/reserved data) is preserved.
     */
    private fun serializeItem(item: DiabloItem?, hellfire: Boolean = false): ByteArray {
        val buffer = ByteBuffer.allocate(ITEM_PACK_SIZE).order(ByteOrder.LITTLE_ENDIAN)
        if (item == null) {
            // Empty slots are marked with idx == 0xFFFF by DevilutionX PackItem.
            buffer.putInt(0) // iSeed
            buffer.putShort(0) // iCreateInfo
            buffer.putShort(0xFFFF.toShort()) // idx
            repeat(ITEM_PACK_SIZE - 2 * Short.SIZE_BYTES - Int.SIZE_BYTES) { buffer.put(0) }
            return buffer.array()
        }

        // Items read from a save are written back byte-for-byte: the raw ItemPack
        // keeps iSeed/flags/mod fields that the editor does not model.
        val raw = item.originalRawBytes
        if (raw != null && raw.size == ITEM_PACK_SIZE && rawItemMatches(raw, item, hellfire)) {
            buffer.put(raw)
            Log.d("D1ItemBuild", "item=\"${item.name}\" rawBytes=${raw.toHexString()} (passthrough)")
            return buffer.array()
        }

        // iSeed == 0 makes the game treat the slot as empty, except for quest
        // uniques whose uid (stored in iSeed) may legitimately be 0.
        val seed = if (item.fromSave) item.iSeed
        else if (item.iSeed == 0) Random.nextInt(1, Int.MAX_VALUE) else item.iSeed
        val baseId = if (item.baseItemId != 0) item.baseItemId else item.itemId

        // bId = identified flag (bit 0) | item quality (bits 1-2).
        val bId = when (item.quality) {
            ItemQuality.NORMAL -> 1
            ItemQuality.MAGIC -> 1 or (1 shl 1)
            ItemQuality.UNIQUE -> 1 or (2 shl 1)
        }
        // Preserve raw flags from the save when present; otherwise derive them
        // (uniques carry CF_UNIQUE, every item stores its level in bits 0-5).
        val createInfo = if (item.fromSave) {
            item.iCreateInfo
        } else when (item.quality) {
            ItemQuality.UNIQUE -> UNIQUE_CREATE_FLAG or (ITEM_LEVEL and CF_LEVEL_MASK)
            else -> ITEM_LEVEL and CF_LEVEL_MASK
        }
        val wValue = if (item.fromSave) item.wValue else DEFAULT_ITEM_VALUE
        val saveIdx = if (item.saveItemIndex >= 0) item.saveItemIndex
            else SaveConstants.toSaveItemIndex(baseId, hellfire)

        buffer.putInt(seed)
        buffer.putShort(createInfo.toShort())
        buffer.putShort(saveIdx.toShort())
        buffer.put(bId.toByte())
        buffer.put(item.durability.coerceIn(0, 0xFF).toByte())
        buffer.put(item.maxDurability.coerceIn(0, 0xFF).toByte())
        buffer.put(item.charges.coerceIn(0, 0xFF).toByte())
        buffer.put(item.maxCharges.coerceIn(0, 0xFF).toByte())
        buffer.putShort(wValue.coerceIn(0, 0xFFFF).toShort()) // wValue
        buffer.putInt(item.dwBuff)
        Log.d(
            "D1ItemBuild",
            "item=\"${item.name}\" quality=${item.quality} baseItemId=$baseId saveIdx=$saveIdx " +
                "bId=$bId iCreateInfo=0x${createInfo.toString(16).uppercase().padStart(4, '0')} " +
                "iSeed=$seed",
        )
        return buffer.array()
    }

    fun exportNativeSave(
        originalBytes: ByteArray,
        hero: HeroCharacter,
        backupDirectory: File,
    ): ByteArray {
        val stagedArchive = File.createTempFile("native_save", ".mpq")
        stagedArchive.writeBytes(originalBytes)

        try {
            val isHellfireSave = hero.gameMod == com.example.data.model.GameMod.HELLFIRE
            // Read the decoded PlayerPack once; every patch below works on it.
            var currentRawHero = NativeSaveBridge.readHero(
                stagedArchive.absolutePath,
                hero.isMultiplayer,
                false,
                isHellfireSave,
                isHellfireSave
            )

            fun patch(field: String, value: Any) {
                currentRawHero = NativeSaveBridge.patchField(currentRawHero, field, value)
            }

            fun scaledHp(value: Int): Long =
                (value.coerceAtLeast(0).toLong() * SaveConstants.HP_MANA_SCALE_FACTOR)
                    .coerceAtMost(Int.MAX_VALUE.toLong())

            // Data Sanitization
            val safeLevel = hero.level.coerceIn(1, 0xFF)
            val safeStatPoints = hero.statPoints.coerceIn(0, 0xFF)
            val safeStrength = hero.strength.coerceIn(0, 0xFF)
            val safeMagic = hero.magic.coerceIn(0, 0xFF)
            val safeDexterity = hero.dexterity.coerceIn(0, 0xFF)
            val safeVitality = hero.vitality.coerceIn(0, 0xFF)

            // Patch Stats
            patch("level", safeLevel.toLong())
            patch("class", hero.heroClass.ordinal.toLong().coerceIn(0L, 0xFFL))
            patch("experience", hero.experience.coerceIn(0L, 0xFFFFFFFFL))
            patch("statPoints", safeStatPoints.toLong())
            patch("baseStrength", safeStrength.toLong())
            patch("baseMagic", safeMagic.toLong())
            patch("baseDexterity", safeDexterity.toLong())
            patch("baseVitality", safeVitality.toLong())
            patch("gold", hero.gold.coerceIn(Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong()))
            patch("hpBase", scaledHp(hero.life))
            patch("maxHpBase", scaledHp(hero.maxLife))
            patch("manaBase", scaledHp(hero.mana))
            patch("maxManaBase", scaledHp(hero.maxMana))

            // Spells: pSplLvl[37] + pMemSpells bitmask + Hellfire pSplLvl2[10].
            // Catalog stores Diablo/Hellfire spell IDs as binaryIndex+1 (1-based),
            // which matches the save bit/index directly. Only known save slots
            // (0..36, 37..46) are written so unknown ids never corrupt the pack.
            val splLvl = ByteArray(37)
            val splLvl2 = ByteArray(10)
            var memSpells = 0L
            for ((id, level) in hero.spellLevels) {
                val spell = com.example.data.model.DiabloSpellsCatalog.ALL_SPELLS.firstOrNull { it.id == id } ?: continue
                val saveId = spell.binaryIndex
                if (saveId !in 0..46) continue
                val lvl = level.coerceIn(0, 15).toByte()
                if (lvl.toInt() <= 0) continue
                if (saveId < 37) {
                    splLvl[saveId] = lvl
                    memSpells = memSpells or (1L shl saveId)
                } else {
                    val i = saveId - 37
                    splLvl2[i] = lvl
                    memSpells = memSpells or (1L shl saveId)
                }
            }
            patch("splLvl", splLvl)
            patch("memSpells", java.lang.Long.valueOf(memSpells))
            patch("splLvl2", splLvl2)

            // Equipment, in DevilutionX InvBody order.
            val invBodyBuffer = ByteBuffer
                .allocate(INV_BODY_SLOTS.size * ITEM_PACK_SIZE)
                .order(ByteOrder.LITTLE_ENDIAN)
            for (slot in INV_BODY_SLOTS) {
                invBodyBuffer.put(serializeItem(hero.equipment[slot], isHellfireSave))
            }
            patch("invBody", invBodyBuffer.array())

            // Backpack (InvList), 40 slots. An item that is also equipped must
            // not be written twice: drop the backpack copy before saving.
            val equippedIds = hero.equipment.values.map { it.id }.toSet()
            val backpackItems = hero.inventory
                .asSequence()
                .filterNot { it.id in equippedIds }
                .toList()

            // InvGrid/_pNumInv must stay consistent with InvList, otherwise the
            // game drops or hides items on load. Build the grid (10x4) together
            // with the item list: only items that fit are written.
            val invGrid = ByteArray(INVENTORY_SLOTS)
            val occupied = BooleanArray(INVENTORY_GRID_WIDTH * INVENTORY_GRID_HEIGHT)
            val invListBuffer = ByteBuffer
                .allocate(INVENTORY_SLOTS * ITEM_PACK_SIZE)
                .order(ByteOrder.LITTLE_ENDIAN)
            var numInv = 0
            for (item in backpackItems) {
                if (numInv >= INVENTORY_SLOTS) break
                // Keep InvList packed: a slot is only consumed by a placed item.
                if (!placeInventoryItem(item, numInv, occupied, invGrid)) continue
                invListBuffer.put(serializeItem(item, isHellfireSave))
                numInv++
            }
            val placedCount = numInv
            while (numInv < INVENTORY_SLOTS) {
                invListBuffer.put(serializeItem(null, isHellfireSave))
                numInv++
            }
            patch("invList", invListBuffer.array())
            patch("invGrid", invGrid)
            patch("numInv", placedCount.toLong())

            NativeSaveBridge.writeHero(
                stagedArchive.absolutePath,
                currentRawHero,
                hero.isMultiplayer,
                false,
                isHellfireSave,
            )
            check(stagedArchive.isFile && stagedArchive.length() > 0L) {
                "Native MPQ writer produced an empty archive."
            }
            return stagedArchive.readBytes().also { result ->
                check(result.isNotEmpty()) { "Native MPQ export returned 0 bytes." }
            }
        } finally {
            stagedArchive.delete()
        }
    }

    /**
     * Places one backpack item on the 10x4 inventory grid.
     *
     * Mirrors DevilutionX InvGrid encoding: the top-left cell stores the item
     * index + 1, every other covered cell stores its negative value. Explicit
     * gridX/gridY coordinates are honored when they are free, otherwise the
     * first free block is used. Returns false when the item does not fit.
     */
    private fun placeInventoryItem(
        item: DiabloItem,
        slotIndex: Int,
        occupied: BooleanArray,
        invGrid: ByteArray,
    ): Boolean {
        val width = item.gridWidth.coerceIn(1, INVENTORY_GRID_WIDTH)
        val height = item.gridHeight.coerceIn(1, INVENTORY_GRID_HEIGHT)

        fun tryPlace(column: Int, row: Int): Boolean {
            if (column < 0 || row < 0 ||
                column + width > INVENTORY_GRID_WIDTH ||
                row + height > INVENTORY_GRID_HEIGHT
            ) return false
            for (r in row until row + height) {
                for (c in column until column + width) {
                    if (occupied[r * INVENTORY_GRID_WIDTH + c]) return false
                }
            }
            for (r in row until row + height) {
                for (c in column until column + width) {
                    val cell = r * INVENTORY_GRID_WIDTH + c
                    occupied[cell] = true
                    invGrid[cell] = if (r == row && c == column) {
                        (slotIndex + 1).toByte()
                    } else {
                        (-(slotIndex + 1)).toByte()
                    }
                }
            }
            return true
        }

        if (item.gridX >= 0 && item.gridY >= 0 && tryPlace(item.gridX, item.gridY)) return true
        for (row in 0..(INVENTORY_GRID_HEIGHT - height)) {
            for (column in 0..(INVENTORY_GRID_WIDTH - width)) {
                if (tryPlace(column, row)) return true
            }
        }
        return false
    }

    /**
     * Analyzes MPQ header info from raw bytes (useful for diagnostic).
     */
    fun analyzeHeader(bytes: ByteArray): MpqHeaderInfo {
        return MpqTool.analyzeMpqHeader(bytes)
    }

    /**
     * Generates a hex dump string for debugging save file content.
     */
    fun generateHexDump(bytes: ByteArray, bytesPerLine: Int = 24): String {
        return MpqTool.formatHexDump(bytes, bytesPerLine)
    }

    private companion object {
        /** sizeof(ItemPack) from pack.h (packed struct). */
        const val ITEM_PACK_SIZE = 19
        const val INVENTORY_SLOTS = 40
        /** DevilutionX inventory grid dimensions (cells). */
        const val INVENTORY_GRID_WIDTH = 10
        const val INVENTORY_GRID_HEIGHT = 4
        /** CF_UNIQUE (1 << 9) and CF_LEVEL (0x3F) from DevilutionX items.h. */
        const val UNIQUE_CREATE_FLAG = 0x200
        const val CF_LEVEL_MASK = 0x3F
        /** Item level written into iCreateInfo for non-unique items. */
        const val ITEM_LEVEL = 50
        /** Default wValue written for items without an explicit value. */
        const val DEFAULT_ITEM_VALUE = 100
        val INV_BODY_SLOTS = arrayOf(
            EquipSlot.HEAD,
            EquipSlot.LEFT_RING,
            EquipSlot.RIGHT_RING,
            EquipSlot.NECK,
            EquipSlot.LEFT_HAND,
            EquipSlot.RIGHT_HAND,
            EquipSlot.TORSO,
        )
    }
}
