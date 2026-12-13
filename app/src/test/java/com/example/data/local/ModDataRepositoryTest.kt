package com.example.data.local

import android.content.Context
import androidx.test.core.app.ApplicationProvider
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
}
