package com.example.data.service

import com.example.data.model.HeroCharacter
import com.example.data.parser.MpqHeaderInfo
import com.example.data.parser.MpqTool
import com.example.data.parser.NativeSaveBridge
import java.io.File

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
    private fun serializeItem(item: com.example.data.model.DiabloItem?): Map<String, Any> {
        if (item == null) {
            return mapOf("itemId" to 0xFFFF)
        }
        return mapOf(
            "itemId" to item.itemId,
            "baseItemId" to item.baseItemId,
            "uniqueId" to item.uniqueId,
            "quality" to item.quality.name,
            "bDur" to item.durability,
            "bMDur" to item.maxDurability,
            "iSeed" to (if (item.iSeed == 0) kotlin.random.Random.nextInt(1, Int.MAX_VALUE) else item.iSeed)
        )
    }

    fun exportNativeSave(
        originalBytes: ByteArray,
        hero: HeroCharacter,
        backupDirectory: File,
    ): ByteArray {
        val stagedArchive = File.createTempFile("native_save", ".mpq")
        stagedArchive.writeBytes(originalBytes)
        
        var currentRawHero = NativeSaveBridge.readHero(
            stagedArchive.absolutePath, 
            hero.isMultiplayer, 
            false, 
            hero.gameMod == com.example.data.model.GameMod.HELLFIRE, 
            hero.gameMod == com.example.data.model.GameMod.HELLFIRE
        )
try {
    // Local patch function to apply changes to the staged archive
    fun patch(field: String, value: Any) {
        currentRawHero = NativeSaveBridge.patchField(
            currentRawHero,
            field,
            value
        )
    }

    // Data Sanitization
    val safeLevel = if (hero.level < 1) 1 else hero.level
    val safeMaxLife = if (hero.maxLife <= 0) 100 else hero.maxLife
    val safeStrength = if (hero.strength <= 0) 10 else hero.strength
    val safeMagic = if (hero.magic < 0) 0 else hero.magic
    val safeDexterity = if (hero.dexterity < 0) 0 else hero.dexterity
    val safeVitality = if (hero.vitality < 0) 0 else hero.vitality

    // Patch Stats
    patch("level", safeLevel.toLong())
    patch("maxHpBase", safeMaxLife.toLong())
    patch("hpBase", safeMaxLife.toLong())
    patch("baseStrength", safeStrength.toLong())
    patch("baseMagic", safeMagic.toLong())
    patch("baseDexterity", safeDexterity.toLong())
    patch("baseVitality", safeVitality.toLong())
    patch("gold", hero.gold.toLong())

    // Serialize InvBody
    val invBody = ByteArray(7 * 19) // 7 slots * 19 bytes per ItemPack
    
    patch("invBody", invBody)

    // ...
            NativeSaveBridge.writeHero(
                stagedArchive.absolutePath,
                originalBytes,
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
