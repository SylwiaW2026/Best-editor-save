package com.example.data.service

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

    /**
     * Uses the native PlayerPack writer on a staged copy of the imported MPQ.
     * Only fields supported by NativeSaveBridge.patchField are patched; every
     * other byte (including unknown/reserved data) is preserved.
     */
    private fun serializeItem(item: DiabloItem?): ByteArray {
        val buffer = ByteBuffer.allocate(ITEM_PACK_SIZE).order(ByteOrder.LITTLE_ENDIAN)
        if (item == null) {
            // Empty slots are marked with idx == 0xFFFF by DevilutionX PackItem.
            buffer.putInt(0) // iSeed
            buffer.putShort(0) // iCreateInfo
            buffer.putShort(0xFFFF.toShort()) // idx
            repeat(ITEM_PACK_SIZE - 2 * Short.SIZE_BYTES - Int.SIZE_BYTES) { buffer.put(0) }
            return buffer.array()
        }

        val seed = if (item.iSeed == 0) Random.nextInt(1, Int.MAX_VALUE) else item.iSeed
        val baseId = if (item.baseItemId != 0) item.baseItemId else item.itemId

        // bId = identified flag (bit 0) | item quality (bits 1-2).
        val bId = when (item.quality) {
            ItemQuality.NORMAL -> 1
            ItemQuality.MAGIC -> 1 or (1 shl 1)
            ItemQuality.UNIQUE -> 1 or (2 shl 1)
        }
        val createInfo = when (item.quality) {
            ItemQuality.UNIQUE -> UNIQUE_CREATE_FLAG or (50 and CF_LEVEL_MASK)
            else -> 0
        }

        buffer.putInt(seed)
        buffer.putShort(createInfo.toShort())
        buffer.putShort(baseId.toShort())
        buffer.put(bId.toByte())
        buffer.put(item.durability.coerceIn(0, 0xFF).toByte())
        buffer.put(item.maxDurability.coerceIn(0, 0xFF).toByte())
        buffer.put(item.charges.coerceIn(0, 0xFF).toByte())
        buffer.put(item.maxCharges.coerceIn(0, 0xFF).toByte())
        buffer.putShort(0) // wValue
        buffer.putInt(0) // dwBuff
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
            // Read the decoded PlayerPack once; every patch below works on it.
            var currentRawHero = NativeSaveBridge.readHero(
                stagedArchive.absolutePath,
                hero.isMultiplayer,
                false,
                hero.gameMod == com.example.data.model.GameMod.HELLFIRE,
                hero.gameMod == com.example.data.model.GameMod.HELLFIRE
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

            // Equipment, in DevilutionX InvBody order.
            val invBodyBuffer = ByteBuffer
                .allocate(INV_BODY_SLOTS.size * ITEM_PACK_SIZE)
                .order(ByteOrder.LITTLE_ENDIAN)
            for (slot in INV_BODY_SLOTS) {
                invBodyBuffer.put(serializeItem(hero.equipment[slot]))
            }
            patch("invBody", invBodyBuffer.array())

            // Backpack (InvList), 40 slots.
            val invListBuffer = ByteBuffer
                .allocate(INVENTORY_SLOTS * ITEM_PACK_SIZE)
                .order(ByteOrder.LITTLE_ENDIAN)
            for (i in 0 until INVENTORY_SLOTS) {
                invListBuffer.put(serializeItem(hero.inventory.getOrNull(i)))
            }
            patch("invList", invListBuffer.array())

            NativeSaveBridge.writeHero(
                stagedArchive.absolutePath,
                currentRawHero,
                hero.isMultiplayer,
                false,
                hero.gameMod == com.example.data.model.GameMod.HELLFIRE,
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
        /** CF_UNIQUE (1 << 9) and CF_LEVEL (0x3F) from DevilutionX items.h. */
        const val UNIQUE_CREATE_FLAG = 0x200
        const val CF_LEVEL_MASK = 0x3F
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
