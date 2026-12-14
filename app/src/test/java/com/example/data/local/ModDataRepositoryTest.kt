package com.example.data.local

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.data.model.GameMod
import com.example.data.model.ItemArmory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ModDataRepositoryTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    private val repo: ModDataRepository
        get() = ModDataRepository.get(context)

    private fun repoFor(mod: GameMod): ModDataRepository = ModDataRepository.get(context, mod)

    @Test
    fun `loads classic item ids and names`() {
        assertEquals("Great Sword", repo.itemName(124))
        assertEquals("Axe", repo.itemName(126))
        assertEquals("Ring", repo.itemName(151))
        assertEquals("Amulet", repo.itemName(154))
    }

    @Test
    fun `finds the grandfather unique`() {
        val unique = repo.findUniqueItemByName("The Grandfather")
        assertNotNull(unique)
        assertEquals("GREATSWR", unique!!.baseItem)
    }

    @Test
    fun `finds a seed that recreates the grandfather`() {
        val result = ItemSeedGenerator.generate(repo, "The Grandfather")
        assertNotNull(result)
        assertEquals(124, result!!.itemId)
        assertFalse(result.requiresUidOffset)
    }

    @Test
    fun `quest uniques store the unique id in the seed`() {
        val result = ItemSeedGenerator.generate(repo, "Arkaine's Valor")
        assertNotNull(result)
        assertTrue(result!!.questUnique)
        assertEquals(7, result.iSeed)
        assertEquals(28, result.itemId)
    }

    @Test
    fun `finds a seed for king's bastard sword`() {
        val item = ItemArmory.FULL_ITEM_LIBRARY.first { it.name == "King's Bastard Sword" }
        val result = MagicItemSeedGenerator.generate(repo, item)
        assertNotNull(result)
        assertEquals(122, result!!.itemId)
    }

    @Test
    fun `finds a seed for godly plate of the whale`() {
        val item = ItemArmory.FULL_ITEM_LIBRARY.first { it.name == "Godly Plate of the Whale" }
        val result = MagicItemSeedGenerator.generate(repo, item)
        assertNotNull(result)
        assertEquals(70, result!!.itemId)
    }

    @Test
    fun `finds a seed for obsidian ring of the zodiac`() {
        val item = ItemArmory.FULL_ITEM_LIBRARY.first {
            it.name == "Obsidian Ring of the Zodiac" && it.prefix == "Obsidian"
        }
        val result = MagicItemSeedGenerator.generate(repo, item)
        assertNotNull(result)
        assertEquals(151, result!!.itemId)
    }

    // ------------------------------------------------------- per-mod loading

    @Test
    fun `middle earth loads its own tables without falling back`() {
        val me = repoFor(GameMod.MIDDLE_EARTH)
        assertEquals(GameMod.MIDDLE_EARTH, me.gameMod)
        assertTrue(me.hasItems)
        assertTrue(me.hasUniqueItems)
        assertTrue(me.allPrefixes().isNotEmpty())
        assertTrue(me.allSuffixes().isNotEmpty())
        assertTrue(me.loadErrors.none { it.contains("using DevilutionX tables") })
    }

    @Test
    fun `middle earth rows with an empty name are skipped`() {
        val me = repoFor(GameMod.MIDDLE_EARTH)
        // 157 data rows, the last one is the empty sentinel row.
        assertEquals(156, me.allItems().size)
        assertNull(me.itemByTableIndex(156))
        assertTrue(me.allItems().none { it.name.isBlank() })
        assertTrue(me.allUniqueItems().none { it.name.isBlank() })
    }

    @Test
    fun `middle earth names differ from the vanilla ones`() {
        val me = repoFor(GameMod.MIDDLE_EARTH)
        assertEquals("Gold", me.itemName(0))
        // Same table index, different mod item: the mod tables really are used.
        assertEquals("Long Knife", me.itemByTableIndex(1)?.name)
        assertEquals("Short Sword", repo.itemByTableIndex(1)?.name)
        assertNotNull(me.findUniqueItemByName("Tuor's Mail of Vinyamar"))
        assertNull(repo.findUniqueItemByName("Tuor's Mail of Vinyamar"))
    }

    @Test
    fun `vkd loads its own tables without falling back`() {
        val vkd = repoFor(GameMod.VKD_MOD)
        assertEquals(GameMod.VKD_MOD, vkd.gameMod)
        assertTrue(vkd.hasItems)
        assertTrue(vkd.hasUniqueItems)
        assertTrue(vkd.loadErrors.none { it.contains("using DevilutionX tables") })
        // 170 data rows, the last one is the empty sentinel row.
        assertEquals(169, vkd.allItems().size)
        assertNull(vkd.itemByTableIndex(169))
        assertNotNull(vkd.findUniqueItemByName("Bovine Plate"))
        assertNull(repo.findUniqueItemByName("Bovine Plate"))
        // Same table index, different item than vanilla.
        assertEquals("Scroll of Identify", vkd.itemByTableIndex(100)?.name)
        assertEquals("Scroll of Infravision", repo.itemByTableIndex(100)?.name)
    }

    @Test
    fun `vkd item ids have no duplicates`() {
        val vkd = repoFor(GameMod.VKD_MOD)
        val ids = vkd.allItems().mapNotNull { it.legacyId.takeIf(String::isNotBlank) }
        assertEquals(ids.size, ids.toSet().size)
    }
}
