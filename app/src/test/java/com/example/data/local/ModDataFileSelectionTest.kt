package com.example.data.local

import com.example.data.model.GameMod
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pure tests for the per-mod file choice; no Android, no assets needed.
 */
class ModDataFileSelectionTest {

    /** Mirrors the real contents of app/src/main/assets/mod_data. */
    private val assetFiles = listOf(
        "DevilutionX item_prefixes.tsv",
        "DevilutionX item_suffixes.tsv",
        "DevilutionX unique_itemdat.tsv",
        "DevilutionX_itemdat.tsv",
        "DevolutionX_unique_itemdat.tsv",
        "MiddleEarth_item_prefixes.tsv",
        "MiddleEarth_item_suffixes.tsv",
        "MiddleEarth_itemdat.tsv",
        "MiddleEarth_unique_itemdat.tsv",
        "VKDMod_item_prefixes.tsv",
        "VKDMod_item_suffixes.tsv",
        "VKDMod_itemdat.tsv",
        "VKDMod_unique_itemdat.tsv",
    )

    /** Assets without the VKDMod tables (e.g. before they were generated). */
    private val assetFilesWithoutVkd = assetFiles.filterNot { it.startsWith("VKDMod") }

    @Test
    fun `vanilla and hellfire use the devilutionx tables`() {
        for (mod in listOf(GameMod.VANILLA_DIABLO, GameMod.HELLFIRE)) {
            val selection = ModDataFileSelection.select(assetFiles, mod)
            assertEquals("DevilutionX_itemdat.tsv", selection.files.items)
            assertEquals("DevilutionX unique_itemdat.tsv", selection.files.uniques)
            assertEquals("DevilutionX item_prefixes.tsv", selection.files.prefixes)
            assertEquals("DevilutionX item_suffixes.tsv", selection.files.suffixes)
            assertFalse(selection.fellBackToDevilutionX)
            assertTrue(selection.problems.isEmpty())
        }
    }

    @Test
    fun `middle earth uses its own tables`() {
        val selection = ModDataFileSelection.select(assetFiles, GameMod.MIDDLE_EARTH)
        assertEquals("MiddleEarth_itemdat.tsv", selection.files.items)
        assertEquals("MiddleEarth_unique_itemdat.tsv", selection.files.uniques)
        assertEquals("MiddleEarth_item_prefixes.tsv", selection.files.prefixes)
        assertEquals("MiddleEarth_item_suffixes.tsv", selection.files.suffixes)
        assertFalse(selection.fellBackToDevilutionX)
        assertTrue(selection.problems.isEmpty())
    }

    @Test
    fun `vkdmod uses its own tables`() {
        val selection = ModDataFileSelection.select(assetFiles, GameMod.VKD_MOD)
        assertEquals("VKDMod_itemdat.tsv", selection.files.items)
        assertEquals("VKDMod_unique_itemdat.tsv", selection.files.uniques)
        assertEquals("VKDMod_item_prefixes.tsv", selection.files.prefixes)
        assertEquals("VKDMod_item_suffixes.tsv", selection.files.suffixes)
        assertFalse(selection.fellBackToDevilutionX)
        assertTrue(selection.problems.isEmpty())
    }

    @Test
    fun `missing vkdmod tables fall back to devilutionx with a readable error`() {
        val selection = ModDataFileSelection.select(assetFilesWithoutVkd, GameMod.VKD_MOD)
        assertEquals("DevilutionX_itemdat.tsv", selection.files.items)
        assertEquals("DevilutionX unique_itemdat.tsv", selection.files.uniques)
        assertEquals("DevilutionX item_prefixes.tsv", selection.files.prefixes)
        assertEquals("DevilutionX item_suffixes.tsv", selection.files.suffixes)
        assertTrue(selection.fellBackToDevilutionX)
        val problem = selection.problems.single()
        assertTrue(problem.contains("VKDMod"))
        assertTrue(problem.contains("items, uniques, prefixes, suffixes"))
        assertTrue(problem.contains("DevilutionX"))
    }

    @Test
    fun `partially present mod files only fall back for the missing kinds`() {
        val files = listOf(
            "DevilutionX_itemdat.tsv",
            "DevilutionX unique_itemdat.tsv",
            "DevilutionX item_prefixes.tsv",
            "DevilutionX item_suffixes.tsv",
            "MiddleEarth_itemdat.tsv",
        )
        val selection = ModDataFileSelection.select(files, GameMod.MIDDLE_EARTH)
        assertEquals("MiddleEarth_itemdat.tsv", selection.files.items)
        assertEquals("DevilutionX unique_itemdat.tsv", selection.files.uniques)
        assertEquals("DevilutionX item_prefixes.tsv", selection.files.prefixes)
        assertEquals("DevilutionX item_suffixes.tsv", selection.files.suffixes)
        assertTrue(selection.fellBackToDevilutionX)
        assertTrue(selection.problems.single().contains("uniques, prefixes, suffixes"))
    }

    @Test
    fun `legacy file names still load for vanilla`() {
        val selection = ModDataFileSelection.select(
            listOf("items.tsv", "uniqueitems.tsv", "prefixes.tsv", "suffixes.tsv"),
            GameMod.VANILLA_DIABLO,
        )
        assertEquals("items.tsv", selection.files.items)
        assertEquals("uniqueitems.tsv", selection.files.uniques)
        assertEquals("prefixes.tsv", selection.files.prefixes)
        assertEquals("suffixes.tsv", selection.files.suffixes)
        assertTrue(selection.problems.isEmpty())
    }
}
