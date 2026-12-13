package com.example.data.local

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.data.model.ItemArmory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ModDataRepositoryTest {

    private val repo: ModDataRepository
        get() = ModDataRepository.get(ApplicationProvider.getApplicationContext<Context>())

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
}
