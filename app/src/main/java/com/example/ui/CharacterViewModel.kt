package com.example.ui

import androidx.lifecycle.ViewModel
import android.util.Log
import com.example.data.local.CustomItemRepository
import com.example.data.local.ItemSeedGenerator
import com.example.data.local.MagicItemSeedGenerator
import com.example.data.local.ModDataRepository
import com.example.data.model.*
import com.example.data.parser.*
import com.example.data.parser.SaveConstants
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

enum class EditorTab(val title: String, val iconLabel: String) {
    HERO("Hero", "Hero Identity"),
    STATS("Stats", "Attributes & Orbs"),
    SPELLS("Spells", "Spellbook"),
    INVENTORY("Inventory", "Equipment & Grid"),
    ARMORY("Armory", "Legendary Catalog"),
    SAVES("Saves & MPQ", "Files & Tools")
}

data class SavedVaultHero(
    val id: String = java.util.UUID.randomUUID().toString(),
    val label: String,
    val character: HeroCharacter,
    val timestamp: String
)

class CharacterViewModel : ViewModel() {

    private val _character = MutableStateFlow(HeroCharacter.createGodly(HeroClass.WARRIOR, "Aidan"))
    private var importedOriginalSave: ByteArray? = null
    private var importedRawHero: ByteArray? = null
    private var lastNativeReadError: String? = null
    private val _hasImportedNativeSave = MutableStateFlow(false)
    val hasImportedNativeSave: StateFlow<Boolean> = _hasImportedNativeSave.asStateFlow()
    val character: StateFlow<HeroCharacter> = _character.asStateFlow()

    private val _activeTab = MutableStateFlow(EditorTab.HERO)
    val activeTab: StateFlow<EditorTab> = _activeTab.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>("Welcome to DevilutionX Hero Editor")
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    private val _mpqInfo = MutableStateFlow<MpqHeaderInfo?>(null)
    val mpqInfo: StateFlow<MpqHeaderInfo?> = _mpqInfo.asStateFlow()

    private val _hexDump = MutableStateFlow<String?>(null)
    val hexDump: StateFlow<String?> = _hexDump.asStateFlow()

    private val _vault = MutableStateFlow<List<SavedVaultHero>>(
        listOf(
            SavedVaultHero(
                label = "Godly MP Warrior Lv50 (multi_0.sv)",
                character = HeroCharacter.createGodly(HeroClass.WARRIOR, "Sir Aidan").copy(isMultiplayer = true, multiplayerSlot = 0),
                timestamp = "Multiplayer Preset"
            ),
            SavedVaultHero(
                label = "Aragorn (Middle Earth Mod)",
                character = HeroCharacter.createGodly(HeroClass.WARRIOR, "Aragorn").copy(
                    gameMod = GameMod.MIDDLE_EARTH,
                    equipment = ItemArmory.getFullRecommendedLoadout(HeroClass.WARRIOR, GameMod.MIDDLE_EARTH)
                ),
                timestamp = "Middle Earth Preset"
            ),
            SavedVaultHero(
                label = "VKD Berserker Lv60 (VKDMod)",
                character = HeroCharacter.createGodly(HeroClass.BARBARIAN, "Kragor").copy(
                    level = 60,
                    gameMod = GameMod.VKD_MOD,
                    equipment = ItemArmory.getFullRecommendedLoadout(HeroClass.BARBARIAN, GameMod.VKD_MOD)
                ),
                timestamp = "VKDMod Preset"
            ),
            SavedVaultHero(
                label = "Archmage Sorcerer Lv50",
                character = HeroCharacter.createGodly(HeroClass.SORCERER, "Jazreth"),
                timestamp = "Hellfire Preset"
            ),
            SavedVaultHero(
                label = "Shadow Rogue Lv50",
                character = HeroCharacter.createGodly(HeroClass.ROGUE, "Moreina"),
                timestamp = "Classic Preset"
            )
        )
    )
    val vault: StateFlow<List<SavedVaultHero>> = _vault.asStateFlow()

    fun selectTab(tab: EditorTab) {
        _activeTab.value = tab
    }

    fun clearStatusMessage() {
        _statusMessage.value = null
    }

    fun showMessage(msg: String) {
        _statusMessage.value = msg
    }

    // Hero Identity
    fun updateName(name: String) {
        _character.update { it.copy(name = name.take(15)) }
    }

    fun updateHeroClass(newClass: HeroClass) {
        _character.update { current ->
            current.copy(
                heroClass = newClass,
                strength = newClass.baseStrength.coerceAtLeast(current.strength.coerceAtMost(newClass.maxStrength)),
                magic = newClass.baseMagic.coerceAtLeast(current.magic.coerceAtMost(newClass.maxMagic)),
                dexterity = newClass.baseDexterity.coerceAtLeast(current.dexterity.coerceAtMost(newClass.maxDexterity)),
                vitality = newClass.baseVitality.coerceAtLeast(current.vitality.coerceAtMost(newClass.maxVitality))
            )
        }
        showMessage("Class changed to ${newClass.displayName}")
    }

    fun setGameMod(mod: GameMod) {
        _character.update { current ->
            // If new mod doesn't support current class (e.g. Vanilla with Barbarian), revert to Warrior
            val newClass = if (mod == GameMod.VANILLA_DIABLO && current.heroClass.isHellfire) {
                HeroClass.WARRIOR
            } else {
                current.heroClass
            }
            val newLevel = current.level.coerceIn(1, mod.maxLevel)
            current.copy(
                gameMod = mod,
                heroClass = newClass,
                level = newLevel
            )
        }
        showMessage("Active Mode: ${mod.displayName}")
    }

    fun setIsMultiplayer(isMp: Boolean) {
        _character.update { it.copy(isMultiplayer = isMp) }
        showMessage(if (isMp) "Switched to Multiplayer Character mode (multi_*.sv)" else "Switched to Single Player Character mode (single_*.sv)")
    }

    fun toggleMultiplayer() {
        val next = !_character.value.isMultiplayer
        setIsMultiplayer(next)
    }

    fun setMultiplayerSlot(slot: Int) {
        val clamped = slot.coerceIn(0, 3)
        _character.update { it.copy(multiplayerSlot = clamped) }
        showMessage("Multiplayer Slot set to #$clamped (multi_$clamped.sv)")
    }

    fun setUnlockedDifficulties(nightmare: Boolean, hell: Boolean) {
        _character.update { it.copy(unlockedNightmare = nightmare, unlockedHell = hell) }
        showMessage("Multiplayer difficulty unlocks updated")
    }

    fun equipRecommendedLoadout() {
        val current = _character.value
        val loadout = ItemArmory.getFullRecommendedLoadout(current.heroClass, current.gameMod)
            .mapValues { (_, item) -> newItemInstance(item, generateSeed = true) }
        _character.update { it.copy(equipment = loadout) }
        showMessage("Equipped recommended loadout for ${current.heroClass.displayName} (${loadout.size} items)")
    }

    fun updateLevel(level: Int) {
        val clamped = level.coerceIn(1, _character.value.gameMod.maxLevel)
        val calculatedXp = HeroCharacter.xpForLevel(clamped)
        _character.update { it.copy(level = clamped, experience = calculatedXp) }
        showMessage("Level set to $clamped (XP updated)")
    }

    fun updateExperience(xp: Long) {
        val clampedXp = xp.coerceIn(0L, 0xFFFFFFFFL)
        val derivedLvl = HeroCharacter.levelForXp(clampedXp)
            .coerceIn(1, _character.value.gameMod.maxLevel)
        _character.update { it.copy(experience = clampedXp, level = derivedLvl) }
    }

    fun updateGold(gold: Long) {
        val clamped = gold.coerceIn(0L, 999_999L)
        _character.update { it.copy(gold = clamped) }
    }

    fun updateDifficulty(diff: String) {
        _character.update { it.copy(difficulty = diff) }
    }

    fun updateDungeonLevel(floor: Int) {
        _character.update { it.copy(dungeonLevel = floor.coerceIn(0, 24)) }
    }

    fun createNewCharacter(heroClass: HeroClass, name: String, mod: GameMod) {
        val newChar = HeroCharacter.createStarter(heroClass, name).copy(gameMod = mod)
        _character.value = newChar
        showMessage("Created new ${heroClass.displayName} for ${mod.displayName}")
    }

    // Stats
    fun modifyStat(stat: String, delta: Int) {
        _character.update { c ->
            when (stat.lowercase()) {
                "strength", "str" -> {
                    val newVal = (c.strength + delta).coerceIn(0, 300)
                    c.copy(strength = newVal, baseStrength = newVal)
                }
                "magic", "mag" -> {
                    val newVal = (c.magic + delta).coerceIn(0, 300)
                    c.copy(magic = newVal, baseMagic = newVal)
                }
                "dexterity", "dex" -> {
                    val newVal = (c.dexterity + delta).coerceIn(0, 300)
                    c.copy(dexterity = newVal, baseDexterity = newVal)
                }
                "vitality", "vit" -> {
                    val newVal = (c.vitality + delta).coerceIn(0, 300)
                    c.copy(vitality = newVal, baseVitality = newVal)
                }
                "points", "statpoints" -> {
                    val newVal = (c.statPoints + delta).coerceIn(0, 999)
                    c.copy(statPoints = newVal)
                }
                else -> c
            }
        }
    }

    fun setStatValue(stat: String, value: Int) {
        _character.update { c ->
            when (stat.lowercase()) {
                "strength", "str" -> {
                    val newVal = value.coerceIn(0, 300)
                    c.copy(strength = newVal, baseStrength = newVal)
                }
                "magic", "mag" -> {
                    val newVal = value.coerceIn(0, 300)
                    c.copy(magic = newVal, baseMagic = newVal)
                }
                "dexterity", "dex" -> {
                    val newVal = value.coerceIn(0, 300)
                    c.copy(dexterity = newVal, baseDexterity = newVal)
                }
                "vitality", "vit" -> {
                    val newVal = value.coerceIn(0, 300)
                    c.copy(vitality = newVal, baseVitality = newVal)
                }
                "points", "statpoints" -> {
                    val newVal = value.coerceIn(0, 999)
                    c.copy(statPoints = newVal)
                }
                else -> c
            }
        }
    }

    fun updateLife(current: Int, max: Int) {
        _character.update {
            val c = current.coerceIn(1, 1500)
            val m = max.coerceIn(1, 1500)
            it.copy(life = c, maxLife = m, baseLife = m)
        }
    }

    fun updateMana(current: Int, max: Int) {
        _character.update {
            val c = current.coerceIn(0, 1500)
            val m = max.coerceIn(0, 1500)
            it.copy(mana = c, maxMana = m, baseMana = m)
        }
    }

    fun toggleManaShield() {
        _character.update { it.copy(manaShieldActive = !it.manaShieldActive) }
        showMessage("Mana Shield ${_character.value.manaShieldActive.let { if (it) "Activated" else "Deactivated" }}")
    }

    // Spells
    fun setSpellLevel(spellId: String, level: Int) {
        _character.update { current ->
            val updated = current.spellLevels.toMutableMap()
            if (level <= 0) {
                updated.remove(spellId)
            } else {
                updated[spellId] = level.coerceIn(1, 15)
            }
            current.copy(spellLevels = updated)
        }
    }

    // Cheats / Quick Enhancements
    fun maxAllSpells() {
        val allSpells = DiabloSpellsCatalog.ALL_SPELLS.associate { it.id to 15 }
        _character.update { it.copy(spellLevels = allSpells) }
        showMessage("All 31 Diablo & Hellfire Spells set to Level 15!")
    }

    fun maxOutAllStats() {
        _character.update { c ->
            val cls = c.heroClass
            c.copy(
                strength = cls.maxStrength,
                baseStrength = cls.maxStrength,
                magic = cls.maxMagic,
                baseMagic = cls.maxMagic,
                dexterity = cls.maxDexterity,
                baseDexterity = cls.maxDexterity,
                vitality = cls.maxVitality,
                baseVitality = cls.maxVitality,
                statPoints = 25
            )
        }
        showMessage("Stats maxed out to class limits (${_character.value.heroClass.displayName})!")
    }

    fun maxGold() {
        _character.update { it.copy(gold = 999_999L) }
        showMessage("Gold set to 999,999!")
    }

    fun fullHeal() {
        _character.update { it.copy(life = it.maxLife, mana = it.maxMana) }
        showMessage("Hit Points and Mana fully restored!")
    }

    // Equipment & Inventory
    fun equipItem(slot: EquipSlot, item: DiabloItem) {
        val isShield = item.baseType.contains("Shield", ignoreCase = true) || item.baseType.contains("Buckler", ignoreCase = true)

        if (slot == EquipSlot.LEFT_HAND && isShield) {
            showMessage("Tarcze można zakładać tylko do slotu Off-Hand (Prawa ręka)!")
            return
        }
        if (slot == EquipSlot.RIGHT_HAND && item.isTwoHanded) {
            showMessage("Bronie dwuręczne można zakładać tylko do slotu Main Hand (Lewa ręka)!")
            return
        }
        if (slot == EquipSlot.RIGHT_HAND && isShield) {
            val mainHandItem = _character.value.equipment[EquipSlot.LEFT_HAND]
            if (mainHandItem?.isTwoHanded == true) {
                showMessage("Zdejmij broń dwuręczną przed założeniem tarczy!")
                return
            }
        }

        val isEquippingFromInventory = _character.value.inventory.any { it.id == item.id }
        // Armory entries are shared templates; equip a fresh instance with its own
        // id and seed so two slots never point at the same item.
        val itemToEquip = if (isEquippingFromInventory) item
            else newItemInstance(item, generateSeed = true)

        var equipped = false
        _character.update { current ->
            val newEquipment = current.equipment.toMutableMap()
            val newInventory = current.inventory.toMutableList()

            var itemsToReturn = 0
            if (newEquipment[slot] != null) itemsToReturn++
            if (slot == EquipSlot.LEFT_HAND && itemToEquip.isTwoHanded && newEquipment[EquipSlot.RIGHT_HAND] != null) itemsToReturn++

            val availableSpace = 40 - newInventory.size + (if (isEquippingFromInventory) 1 else 0)

            if (itemsToReturn > availableSpace) {
                showMessage("Brak miejsca w plecaku na zdjęte przedmioty!")
                return@update current
            }

            newEquipment[slot]?.let { previousItem -> newInventory.add(previousItem) }

            if (slot == EquipSlot.LEFT_HAND && itemToEquip.isTwoHanded) {
                newEquipment.remove(EquipSlot.RIGHT_HAND)?.let { offHandItem -> newInventory.add(offHandItem) }
            }

            if (isEquippingFromInventory) {
                newInventory.removeAll { it.id == itemToEquip.id }
            }

            newEquipment[slot] = itemToEquip
            equipped = true
            current.copy(equipment = newEquipment, inventory = newInventory)
        }
        if (equipped) {
            showMessage("Equipped ${itemToEquip.fullTitle} in ${slot.displayName}")
        }
    }

    fun unequipItem(slot: EquipSlot) {
        _character.update { current ->
            val item = current.equipment[slot]
            if (item != null) {
                val newEquipment = current.equipment.toMutableMap()
                newEquipment.remove(slot)
                val newInventory = current.inventory.toMutableList()
                newInventory.add(item)
                current.copy(equipment = newEquipment, inventory = newInventory)
            } else {
                current
            }
        }
        showMessage("Unequipped ${slot.displayName} to backpack")
    }

    fun addItemToInventory(item: DiabloItem) {
        _character.update { current ->
            if (current.inventory.size < 40) {
                val newItem = newItemInstance(item, generateSeed = true)
                current.copy(inventory = current.inventory + newItem)
            } else {
                current
            }
        }
        showMessage("Added ${item.fullTitle} to Backpack")
    }

    /**
     * Catalog entries are shared templates. Make a fresh instance with a new id;
     * for uniques, ask [ItemSeedGenerator] for a seed that recreates that unique
     * in game (instead of a random item of the same base type).
     */
    private fun newItemInstance(item: DiabloItem, generateSeed: Boolean): DiabloItem {
        val prepared = if (generateSeed) withGeneratedItemSeed(item) else item
        return prepared.copy(
            id = java.util.UUID.randomUUID().toString(),
            iSeed = if (prepared.fromSave) prepared.iSeed
            else kotlin.random.Random.nextInt(1, Int.MAX_VALUE),
            originalRawBytes = null,
            saveItemIndex = -1,
        )
    }

    /** Item tables of the active game mode; null until the app loads them. */
    private fun activeModRepository(): ModDataRepository? =
        ModDataRepository.peek(_character.value.gameMod)

    private fun withGeneratedItemSeed(item: DiabloItem): DiabloItem {
        val repo = activeModRepository() ?: return item
        val applied = when (item.quality) {
            ItemQuality.UNIQUE -> ItemSeedGenerator.generate(repo, item.name)?.let {
                GeneratedSeed(it.itemId, it.iSeed, it.iCreateInfo, it.dwBuff)
            }
            ItemQuality.MAGIC -> MagicItemSeedGenerator.generate(repo, item)?.let {
                GeneratedSeed(it.itemId, it.iSeed, it.iCreateInfo, it.dwBuff)
            }
            ItemQuality.NORMAL -> null
        } ?: return item
        return item.copy(
            baseItemId = applied.itemId,
            iSeed = applied.iSeed,
            iCreateInfo = applied.iCreateInfo,
            dwBuff = applied.dwBuff,
            wValue = 100,
            fromSave = true,
            saveItemIndex = -1,
            originalRawBytes = null,
        )
    }

    private data class GeneratedSeed(
        val itemId: Int,
        val iSeed: Int,
        val iCreateInfo: Int,
        val dwBuff: Int,
    )

    fun removeItemFromInventory(itemId: String) {
        _character.update { current ->
            current.copy(inventory = current.inventory.filterNot { it.id == itemId })
        }
        showMessage("Item removed from Backpack")
    }

    fun setBeltSlot(index: Int, item: DiabloItem?) {
        if (index in 0..7) {
            _character.update { current ->
                val newBelt = current.belt.toMutableList()
                newBelt[index] = item
                current.copy(belt = newBelt)
            }
        }
    }

    // Save & Load (Noctonic JSON & DevilutionX MPQ)
    fun importNoctonicJson(jsonStr: String): Boolean {
        return try {
            val loaded = NoctonicJsonParser.fromJson(jsonStr)
            // JSON is character data, not the original MPQ container needed for a safe .sv/.hsv round-trip.
            importedOriginalSave = null
            importedRawHero = null
            _hasImportedNativeSave.value = false
            _character.value = applyCustomItemNames(loaded)
            showMessage("Successfully imported character: ${loaded.name} (Lv ${loaded.level} ${loaded.heroClass.displayName})")
            true
        } catch (e: Exception) {
            showMessage("JSON Parse error: ${e.message}")
            false
        }
    }

    fun getNoctonicJson(): String {
        return NoctonicJsonParser.toJson(_character.value)
    }

    // Helper to format item for C++ consumption
    private fun itemToMap(item: DiabloItem): Map<String, Any> = mapOf(
        "itemId" to item.itemId,
        "quality" to item.quality.name,
        "itemLevel" to 50, // Default for now
        "bDur" to item.durability,
        "bMDur" to item.maxDurability
    )
    
    fun importSaveBytes(bytes: ByteArray, filename: String): Boolean {
        Log.d("D1SaveBridge", "Importing save: $filename, size: ${bytes.size}")
        importedOriginalSave = null
        importedRawHero = null
        _hasImportedNativeSave.value = false
        var stagedArchive: File? = null
        return try {
            require(bytes.isNotEmpty()) { "Selected save file is empty (0 bytes)." }
            val lower = filename.lowercase()
            val extension = if (lower.endsWith(".${SaveConstants.HELLFIRE_EXTENSION}")) SaveConstants.HELLFIRE_EXTENSION else SaveConstants.STANDARD_EXTENSION

            stagedArchive = File.createTempFile(SaveConstants.TEMP_FILE_PREFIX, ".$extension")
            stagedArchive.writeBytes(bytes)

            var isMultiplayer = lower.contains("multi") || lower.contains(SaveConstants.MULTIPLAYER_PREFIX.replace("_", ""))
            var isHellfire = extension == SaveConstants.HELLFIRE_EXTENSION || lower.contains("hellfire") || lower.contains("hf")
            var isSpawn = lower.contains("spawn")

            Log.d("D1SaveBridge", "Flags: multi=$isMultiplayer hellfire=$isHellfire spawn=$isSpawn")

            var rawHero = tryReadHero(stagedArchive.absolutePath, isMultiplayer, isSpawn, isHellfire)

            if (rawHero == null || rawHero.isEmpty()) {
                Log.w("D1SaveBridge", "First attempt failed, retrying with flipped flags")
                rawHero = tryReadHero(stagedArchive.absolutePath, !isMultiplayer, isSpawn, !isHellfire)
                if (rawHero != null && rawHero.isNotEmpty()) {
                    isMultiplayer = !isMultiplayer
                    isHellfire = !isHellfire
                }
            }

            if (rawHero != null && rawHero.isNotEmpty()) {
                importedOriginalSave = bytes.copyOf()
                importedRawHero = rawHero.copyOf()
                _hasImportedNativeSave.value = true
                val parsedHero = parseNativePlayerPack(rawHero, isHellfire).copy(
                    isMultiplayer = isMultiplayer,
                    gameMod = if (isHellfire) GameMod.HELLFIRE else _character.value.gameMod
                ) 
                _character.value = parsedHero
                showMessage("Successfully imported $filename")
                true
            } else {
                showMessage("Import failed: ${lastNativeReadError ?: "No hero data found"}")
                false
            }
        } catch (e: Exception) {
            Log.e("D1SaveBridge", "Błąd importu: ${e.message}", e)
            showMessage("Crash caught: ${e.message}")
            false
        } finally {
            try {
                stagedArchive?.delete()
            } catch (e: Exception) {
                Log.e("D1SaveBridge", "Error deleting staged archive", e)
            }
        }
    }

    private fun tryReadHero(path: String, multiplayer: Boolean, spawn: Boolean, hellfire: Boolean): ByteArray? {
        return try {
            NativeSaveBridge.readHero(path, multiplayer, spawn, hellfire, hellfire)
        } catch (e: Exception) {
            lastNativeReadError = e.message ?: e.javaClass.simpleName
            Log.w("D1SaveBridge", "readHero failed (multi=$multiplayer hf=$hellfire): $lastNativeReadError", e)
            null
        }
    }
    private fun parseNativePlayerPack(raw: ByteArray, isHellfire: Boolean = false): HeroCharacter {
        val buffer = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN)

        // Expanded (Hellfire) saves index the expanded item table; mod saves
        // keep the active character's mod so names come from its own tables.
        val saveMod = if (isHellfire) GameMod.HELLFIRE else _character.value.gameMod
        val modRepo = ModDataRepository.peek(saveMod)
        
        // Keep in sync with sizeof(PlayerPack) in native pack.h.
        if (raw.size < 1266) {
            throw IllegalArgumentException("Hero payload too small: ${raw.size} bytes; expected at least 1266.")
        }

        // pName starts at 0x10 (16)
        val nameBytes = ByteArray(32)
        buffer.position(0x10)
        buffer.get(nameBytes)
        val rawName = String(nameBytes).substringBefore('\u0000').trim()
        val parsedName = if (rawName.any { it.code < 32 || it.code > 126 }) "Hero" else rawName

        // pClass = 48 (1 byte)
        val classIndex = buffer.get(48).toInt() and 0xFF
        val heroClass = HeroClass.fromIndex(classIndex)

        // pBaseStr = 49 (1 byte), pBaseMag = 50 (1 byte), pBaseDex = 51 (1 byte), pBaseVit = 52 (1 byte)
        val baseStrength = buffer.get(49).toInt() and 0xFF
        val baseMagic = buffer.get(50).toInt() and 0xFF
        val baseDexterity = buffer.get(51).toInt() and 0xFF
        val baseVitality = buffer.get(52).toInt() and 0xFF

        // pLevel = 53 (1 byte), pStatPts = 54 (1 byte)
        val level = buffer.get(53).toInt() and 0xFF
        val statPoints = buffer.get(54).toInt() and 0xFF

        // pExperience = 55 (4 bytes)
        val experience = buffer.getInt(55).toLong() and 0xFFFFFFFFL

        // pGold = 59 (4 bytes)
        val gold = buffer.getInt(59).toLong() and 0xFFFFFFFFL

        // pHPBase = 63 (4 bytes)
        val rawHpBase = buffer.getInt(63) / 64
        // pMaxHPBase = 67 (4 bytes)
        val rawMaxHp = buffer.getInt(67) / 64
        // pSplLvl starts at 0x4F (79)
        val spellLevels = mutableMapOf<String, Int>()
        val binaryToId = mapOf(
            0 to "firebolt", 1 to "fireball", 2 to "lightning", 3 to "flash", 4 to "identify",
            5 to "town_portal", 6 to "healing", 7 to "heal_other", 8 to "holy_bolt", 9 to "resurrect",
            10 to "chain_lightning", 11 to "telekinesis", 12 to "teleport", 13 to "stone_curse", 
            14 to "phasing", 15 to "mana_shield", 16 to "elemental", 17 to "fire_wall", 
            18 to "infravision", 19 to "nova", 20 to "golem", 21 to "blood_star", 
            22 to "bone_spirit", 23 to "guardian", 24 to "apocalypse", 25 to "etherealize", 
            26 to "corpse_explosion", 27 to "teleport_other", 28 to "blood_boil", 
            29 to "ring_of_fire", 30 to "lightning_wall", 31 to "immolation", 
            32 to "reflect", 33 to "berserk", 34 to "search", 35 to "jester"
        )
        for (i in 0 until 37) {
            val level = buffer.get(79 + i).toInt() and 0xFF
            if (level > 0) {
                binaryToId[i]?.let { spellLevels[it] = level.coerceIn(1, 15) }
            }
        }

        // Helper to parse ItemPack from buffer
        fun parseItem(offset: Int): DiabloItem? {
            if (offset + 19 > raw.size) return null
            val iSeed = buffer.getInt(offset)
            val iCreateInfo = buffer.getShort(offset + 4).toInt() and 0xFFFF
            val saveIdx = buffer.getShort(offset + 6).toInt() and 0xFFFF
            // Empty slots are packed as idx == 0xFFFF (or all zeroes). A zero
            // seed with a real idx is valid for quest uniques (uid 0).
            if (saveIdx == 0xFFFF || (saveIdx == 0 && iSeed == 0)) return null
            // Hellfire saves use the expanded table; normalise to classic ids.
            val idx = SaveConstants.fromSaveItemIndex(saveIdx, isHellfire)

            val bId = buffer.get(offset + 8).toInt() and 0xFF
            val bDur = buffer.get(offset + 9).toInt() and 0xFF
            val bMDur = buffer.get(offset + 10).toInt() and 0xFF
            val bCh = buffer.get(offset + 11).toInt() and 0xFF
            val bMCh = buffer.get(offset + 12).toInt() and 0xFF
            val wValue = buffer.getShort(offset + 13).toInt() and 0xFFFF
            val dwBuff = buffer.getInt(offset + 15)
            val quality = when ((bId shr 1) and 0x3) {
                2 -> ItemQuality.UNIQUE
                1 -> ItemQuality.MAGIC
                else -> ItemQuality.NORMAL
            }

            // The save stores the base item index in idx, so match the catalog
            // by baseItemId (never by list position) and keep the raw fields.
            val template = ItemArmory.FULL_ITEM_LIBRARY.firstOrNull {
                it.baseItemId == idx && it.quality == quality
            } ?: ItemArmory.FULL_ITEM_LIBRARY.firstOrNull {
                it.baseItemId == idx
            }
            val modInfo = if (template == null) {
                modRepo?.let { repo ->
                    if (isHellfire && SaveConstants.isHellfireOnlyIndex(saveIdx)) {
                        repo.itemByTableIndex(saveIdx)
                    } else {
                        repo.itemByClassicId(idx) ?: repo.itemByTableIndex(idx)
                    }
                }
            } else null
            val fallbackName = modInfo?.name ?: "Unknown Item (ID: $idx)"
            val base = template ?: DiabloItem(
                name = fallbackName,
                baseType = fallbackName,
                baseItemId = idx,
                defaultSlot = modInfo?.defaultSlot,
                isUnknownType = true
            )

            return base.copy(
                id = java.util.UUID.randomUUID().toString(),
                baseItemId = idx,
                iSeed = iSeed,
                fromSave = true,
                saveItemIndex = saveIdx,
                // Keep the exact 19 bytes for a byte-for-byte write-back.
                originalRawBytes = ByteArray(19) { buffer.get(offset + it) },
                iCreateInfo = iCreateInfo,
                wValue = wValue,
                dwBuff = dwBuff,
                durability = bDur,
                maxDurability = bMDur,
                charges = bCh,
                maxCharges = bMCh,
                quality = quality
            )
        }
        
        fun isUnknownItem(item: DiabloItem): Boolean = item.isUnknownType

        /** Gives catalog-less (mod) items a readable label: user name > TSV name > slot. */
        fun nameForSlot(item: DiabloItem, slot: EquipSlot): DiabloItem {
            if (!isUnknownItem(item)) return item
            val customName = CustomItemRepository.peek()?.getCustomName(item.baseItemId)
            val modName = modRepo?.itemName(item.baseItemId)
            val label = customName ?: modName
            if (label != null) {
                return item.copy(name = label, baseType = label, defaultSlot = slot)
            }
            val slotLabel = when (slot) {
                EquipSlot.LEFT_HAND -> "Unknown Weapon"
                EquipSlot.RIGHT_HAND -> "Unknown Shield"
                EquipSlot.TORSO -> "Unknown Armor"
                EquipSlot.HEAD -> "Unknown Helm"
                EquipSlot.NECK -> "Unknown Amulet"
                EquipSlot.LEFT_RING, EquipSlot.RIGHT_RING -> "Unknown Ring"
            }
            // baseType drives fullTitle/inferredSlot for NORMAL items.
            val titled = "$slotLabel (ID: ${item.baseItemId})"
            return item.copy(name = titled, baseType = titled, defaultSlot = slot)
        }

        fun itemFitsSlot(item: DiabloItem, slot: EquipSlot): Boolean {
            // Unknown/mod items are trusted to be in the slot the save put them in.
            if (isUnknownItem(item)) return true
            return when (slot) {
                EquipSlot.HEAD, EquipSlot.TORSO, EquipSlot.NECK -> item.inferredSlot == slot
                // Rings and hand slots are interchangeable in Diablo saves.
                EquipSlot.LEFT_RING, EquipSlot.RIGHT_RING -> item.baseType.contains("Ring", ignoreCase = true)
                EquipSlot.LEFT_HAND, EquipSlot.RIGHT_HAND ->
                    item.inferredSlot == EquipSlot.LEFT_HAND || item.inferredSlot == EquipSlot.RIGHT_HAND
            }
        }

        val equipment = mutableMapOf<EquipSlot, DiabloItem>()
        val inventory = mutableListOf<DiabloItem>()
        val slots = arrayOf(
            EquipSlot.HEAD, EquipSlot.LEFT_RING, EquipSlot.RIGHT_RING, 
            EquipSlot.NECK, EquipSlot.LEFT_HAND, EquipSlot.RIGHT_HAND, 
            EquipSlot.TORSO
        )
        // pack.h: sizeof(ItemPack)=19, InvBody offset=0x7C.
        for (i in slots.indices) {
            parseItem(0x7C + i * 19)?.let { item ->
                if (itemFitsSlot(item, slots[i])) {
                    // Unknown/mod items get a readable label from their slot.
                    equipment[slots[i]] = nameForSlot(item, slots[i])
                } else {
                    inventory.add(item)
                }
            }
        }

        // pack.h: InvList offset=0x101 (0x7C + 7 * 19).
        for (i in 0 until 40) {
            parseItem(0x101 + i * 19)?.let { inventory.add(it) }
        }

        val parsed = _character.value.copy(
            name = if (parsedName.isBlank()) "Bezimienny" else parsedName,
            heroClass = heroClass,
            level = level,
            experience = experience,
            gold = gold,
            statPoints = statPoints,
            baseStrength = baseStrength,
            strength = baseStrength,
            baseMagic = baseMagic,
            magic = baseMagic,
            baseDexterity = baseDexterity,
            dexterity = baseDexterity,
            baseVitality = baseVitality,
            vitality = baseVitality,
            life = rawHpBase,
            maxLife = rawMaxHp,
            baseLife = rawMaxHp,
            mana = buffer.getInt(71) / 64,
            maxMana = buffer.getInt(75) / 64,
            baseMana = buffer.getInt(75) / 64,
            spellLevels = spellLevels,
            equipment = equipment,
            inventory = inventory
        )
        return applyCustomItemNames(parsed)
    }

    // Custom item dictionary (names for mod items unknown to ItemArmory)
    fun customNameFor(id: Int): String? = CustomItemRepository.peek()?.getCustomName(id)

    fun setCustomItemName(item: DiabloItem, name: String) {
        val repo = CustomItemRepository.peek()
        if (repo == null) {
            showMessage("Custom item dictionary is not initialized.")
            return
        }
        val trimmed = name.trim()
        val fallback = activeModRepository()?.itemName(item.baseItemId)
            ?: "Unknown Item (ID: ${item.baseItemId})"
        val label = trimmed.ifEmpty { fallback }
        repo.setCustomName(item.baseItemId, trimmed)
        _character.update { current ->
            fun renamed(candidate: DiabloItem): DiabloItem {
                if (!candidate.isUnknownType || candidate.baseItemId != item.baseItemId) return candidate
                return candidate.copy(name = label, baseType = label)
            }
            current.copy(
                equipment = current.equipment.mapValues { (_, candidate) -> renamed(candidate) },
                inventory = current.inventory.map { renamed(it) },
                belt = current.belt.map { it?.let(::renamed) }
            )
        }
        showMessage(
            if (trimmed.isEmpty()) "Cleared name for item ID ${item.baseItemId}"
            else "Saved name: $trimmed"
        )
    }

    fun exportCustomItemDictionary(): String =
        CustomItemRepository.peek()?.exportToJson() ?: "{}"

    fun importCustomItemDictionary(json: String): Boolean {
        val repo = CustomItemRepository.peek() ?: return false
        return runCatching {
            repo.importFromJson(json)
            _character.update { applyCustomItemNames(it) }
            true
        }.getOrElse {
            showMessage("Dictionary import failed: ${it.message}")
            false
        }
    }

    private fun applyCustomItemNames(hero: HeroCharacter): HeroCharacter {
        val repo = CustomItemRepository.peek() ?: return hero
        fun named(candidate: DiabloItem): DiabloItem {
            if (!candidate.isUnknownType) return candidate
            val name = repo.getCustomName(candidate.baseItemId) ?: return candidate
            return candidate.copy(name = name, baseType = name)
        }
        return hero.copy(
            equipment = hero.equipment.mapValues { (_, candidate) -> named(candidate) },
            inventory = hero.inventory.map { named(it) },
            belt = hero.belt.map { it?.let(::named) }
        )
    }

    fun exportSaveMpqBytes(backupDirectory: java.io.File? = null): ByteArray {
        val original = importedOriginalSave
            ?: throw IllegalStateException("No imported MPQ bytes available for native save export.")
        
        val dir = backupDirectory 
            ?: throw IllegalArgumentException("Backup directory is required for native save export.")

        return com.example.data.service.SaveFileService().exportNativeSave(
            originalBytes = original,
            hero = _character.value,
            backupDirectory = java.io.File(dir, "native-save-backups"),
        )
    }

    fun inspectImportedSave() {
        val original = importedOriginalSave
            ?: throw IllegalStateException("Najpierw otwórz oryginalny plik .sv/.hsv.")
        require(original.isNotEmpty()) { "Otwarty plik zapisu jest pusty." }
        inspectBytes(original)
    }

    fun inspectBytes(bytes: ByteArray) {
        val mpq = MpqTool.analyzeMpqHeader(bytes)
        _mpqInfo.value = mpq
        _hexDump.value = MpqTool.formatHexDump(bytes, 32)
    }

    // Vault
    fun saveToVault(label: String) {
        val cleanLabel = if (label.isBlank()) "${_character.value.name} (Lv ${_character.value.level})" else label
        val newVaultItem = SavedVaultHero(
            label = cleanLabel,
            character = _character.value,
            timestamp = "Local Snapshot"
        )
        _vault.update { listOf(newVaultItem) + it }
        showMessage("Saved snapshot \"$cleanLabel\" to Vault")
    }

    fun loadFromVault(vaultItem: SavedVaultHero) {
        _character.value = vaultItem.character
        showMessage("Loaded \"${vaultItem.label}\" from Vault")
    }
}
