package com.example.data.service

import com.example.data.model.HeroCharacter
import com.example.data.parser.MpqHeaderInfo
import com.example.data.parser.MpqTool
import com.example.data.parser.NativeSaveBridge
import com.example.data.parser.SaveConstants
import java.io.File
import java.util.UUID

/**
 * Service for handling DevilutionX save file I/O operations.
 * Acts as a clean interface between the ViewModel and parsing utilities.
 */
class SaveFileService {

    /**
     * Uses the native PlayerPack writer on a staged copy of the imported MPQ.
     * The original bytes are backed up before the staged archive is modified.
     * Only fields currently supported by NativeSaveBridge.patchField are patched.
     */
    private fun serializeItem(item: com.example.data.model.DiabloItem?): ByteArray {
        val buffer = java.nio.ByteBuffer.allocate(19).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        if (item == null) {
            buffer.putInt(0) // iSeed=0 for empty
            repeat(15) { buffer.put(0.toByte()) }
        } else {
            // Ensure iSeed is not 0
            val seed = if (item.iSeed == 0) kotlin.random.Random.nextInt(1, Int.MAX_VALUE) else item.iSeed
            buffer.putInt(seed)
            buffer.putShort(0) // iCreateInfo
            // Ensure itemId is cast properly from the model's itemId field
            buffer.putShort(item.itemId.toShort())
            buffer.put(0.toByte()) // bId
            buffer.put(item.durability.toByte())
            buffer.put(item.maxDurability.toByte())
            buffer.put(0.toByte()) // bCh
            buffer.put(0.toByte()) // bMCh
            buffer.putShort(0) // wValue
            buffer.putInt(0) // dwBuff
        }
        return buffer.array()
    }

    fun exportNativeSave(
        originalBytes: ByteArray,
        hero: HeroCharacter,
        backupDirectory: File,
    ): ByteArray {
        require(originalBytes.isNotEmpty()) { "No imported MPQ bytes are available." }
        check(backupDirectory.mkdirs() || backupDirectory.isDirectory) {
            "Unable to create native save backup directory."
        }

        val id = UUID.randomUUID().toString()
        val extension = if (hero.gameMod == com.example.data.model.GameMod.HELLFIRE) SaveConstants.HELLFIRE_EXTENSION else SaveConstants.STANDARD_EXTENSION
        val stagedArchive = File(backupDirectory, "${SaveConstants.TEMP_FILE_PREFIX.replace("-", "_")}$id.$extension")
        val backupFile = File(backupDirectory, "native-backup-$id.bak")
        backupFile.writeBytes(originalBytes)
        stagedArchive.writeBytes(originalBytes)

        try {
            val isHellfire = hero.gameMod == com.example.data.model.GameMod.HELLFIRE
            var rawHero = NativeSaveBridge.readHero(
                stagedArchive.absolutePath,
                hero.isMultiplayer,
                false,
                isHellfire,
                isHellfire
            )
            fun patch(field: String, value: Any, min: Long = Long.MIN_VALUE, max: Long = Long.MAX_VALUE) {
                val coercedValue = when (value) {
                    is Long -> value.coerceIn(min, max)
                    is Int -> value.toLong().coerceIn(min, max)
                    else -> value
                }
                rawHero = NativeSaveBridge.patchField(rawHero, field, coercedValue)
            }

            patch("level", hero.level.toLong(), 0L, 255L)
            patch("class", hero.heroClass.ordinal.toLong(), 0L, 255L)
            patch("baseStrength", hero.baseStrength.toLong(), 0L, 255L)
            patch("baseMagic", hero.baseMagic.toLong(), 0L, 255L)
            patch("baseDexterity", hero.baseDexterity.toLong(), 0L, 255L)
            patch("baseVitality", hero.baseVitality.toLong(), 0L, 255L)
            patch("statPoints", hero.statPoints.toLong(), 0L, 255L)
            patch("experience", hero.experience, 0L, 4294967295L)
            patch("gold", hero.gold, Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())
            patch("hpBase", hero.baseLife.toLong() * SaveConstants.HP_MANA_SCALE_FACTOR, Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())
            patch("maxHpBase", hero.maxLife.toLong() * SaveConstants.HP_MANA_SCALE_FACTOR, Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())
            patch("manaBase", hero.baseMana.toLong() * SaveConstants.HP_MANA_SCALE_FACTOR, Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())
            patch("maxManaBase", hero.maxMana.toLong() * SaveConstants.HP_MANA_SCALE_FACTOR, Int.MIN_VALUE.toLong(), Int.MAX_VALUE.toLong())

            // Spell Mapping
            val pSplLvl = IntArray(37) { 0 }
            val pSplLvl2 = IntArray(10) { 0 }
            hero.spellLevels.forEach { (spellId, level) ->
                val index = com.example.data.parser.DiabloSpellsCatalog.ALL_SPELLS.indexOfFirst { it.id == spellId }
                if (index in 0..36) pSplLvl[index] = level
                else if (index in 37..46) pSplLvl2[index - 37] = level
            }
            patch("pSplLvl", pSplLvl.toList())
            patch("pSplLvl2", pSplLvl2.toList())

            // Serialize InvBody
            val invBodyBuffer = java.nio.ByteBuffer.allocate(7 * 19)
            val slots = arrayOf(
                com.example.data.model.EquipSlot.HEAD, com.example.data.model.EquipSlot.LEFT_RING, com.example.data.model.EquipSlot.RIGHT_RING, 
                com.example.data.model.EquipSlot.NECK, com.example.data.model.EquipSlot.LEFT_HAND, com.example.data.model.EquipSlot.RIGHT_HAND, 
                com.example.data.model.EquipSlot.TORSO
            )
            for (slot in slots) {
                invBodyBuffer.put(serializeItem(hero.equipment[slot]))
            }
            patch("invBody", invBodyBuffer.array())

            // Serialize InvList
            val invListBuffer = java.nio.ByteBuffer.allocate(40 * 19)
            for (i in 0 until 40) {
                invListBuffer.put(serializeItem(hero.inventory.getOrNull(i)))
            }
            patch("invList", invListBuffer.array())

            NativeSaveBridge.writeHero(
                stagedArchive.absolutePath,
                rawHero,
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
}
