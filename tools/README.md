# Mod item data (TSV)

`app/src/main/assets/mod_data/` holds the item tables the editor reads. Each game
mode has its own file prefix, chosen in `ModDataFileSelection`:

| Game mode | Files |
| --- | --- |
| Diablo 1, Hellfire | `DevilutionX_itemdat.tsv`, `DevilutionX unique_itemdat.tsv`, `DevilutionX item_prefixes.tsv`, `DevilutionX item_suffixes.tsv` |
| Middle Earth | `MiddleEarth_itemdat.tsv`, `MiddleEarth_unique_itemdat.tsv`, `MiddleEarth_item_prefixes.tsv`, `MiddleEarth_item_suffixes.tsv` |
| VKDMod | `VKDMod_itemdat.tsv`, `VKDMod_unique_itemdat.tsv`, `VKDMod_item_prefixes.tsv`, `VKDMod_item_suffixes.tsv` |

## Where the data comes from

Item tables are **code, not MPQ content**: in Diablo and in DevilutionX-based mods
the item, unique and affix tables live in `Source/itemdat.cpp`. The MPQ holds
graphics, sounds and levels, so unpacking a mod's MPQ does not yield
`items.tsv`/`uniqueitems.tsv`. The tables are generated from the mod's source:

- Middle Earth: https://github.com/DakkJaniels/DevilutionX-MiddleEarthMod
  commit `aac82a9c1832` (2023-04-05), files `Source/itemdat.cpp` + `Source/itemdat.h`.
- VKDMod: https://github.com/wkdgmr/wkdmod
  commit `8393e530a289` (2025-08-12), files `Source/itemdat.cpp` + `Source/itemdat.h`.

The converter reads the `ItemData` field order from `itemdat.h`, so it handles
both layouts (Middle Earth has the two monster drop-rate columns, VKDMod does
not). The `id` column comes from the `_item_indexes` enum by table index, with
the source's `/*IDI_...*/` row comment only as a fallback (VKDMod copies a stale
comment onto a few rows). Empty sentinel rows stay in the TSVs so row indexes
match save `idx`; the loader skips them. Trailing empty sentinel rows of the
prefix/suffix tables are dropped by the script.

## Regenerating the TSVs

```sh
# Middle Earth
curl -sL -o /tmp/me_itemdat.cpp https://raw.githubusercontent.com/DakkJaniels/DevilutionX-MiddleEarthMod/aac82a9c1832/Source/itemdat.cpp
curl -sL -o /tmp/me_itemdat.h   https://raw.githubusercontent.com/DakkJaniels/DevilutionX-MiddleEarthMod/aac82a9c1832/Source/itemdat.h
python3 tools/itemdat_to_tsv.py /tmp/me_itemdat.cpp /tmp/me_out

# VKDMod
curl -sL -o /tmp/wkd_itemdat.cpp https://raw.githubusercontent.com/wkdgmr/wkdmod/8393e530a289/Source/itemdat.cpp
curl -sL -o /tmp/wkd_itemdat.h   https://raw.githubusercontent.com/wkdgmr/wkdmod/8393e530a289/Source/itemdat.h
python3 tools/itemdat_to_tsv.py /tmp/wkd_itemdat.cpp /tmp/wkd_out
```

Then copy `items.tsv` → `<Prefix>_itemdat.tsv`, `uniqueitems.tsv` →
`<Prefix>_unique_itemdat.tsv`, `prefixes.tsv` → `<Prefix>_item_prefixes.tsv`,
`suffixes.tsv` → `<Prefix>_item_suffixes.tsv` (prefixes: `MiddleEarth`,
`VKDMod`).

The script keeps the row order of `AllItemsList` because save files store the
item index (`idx`), not the name. The last Middle Earth row is a sentinel with an
empty name and is skipped by `ModDataRepository`.

## Adding another mod

1. Get the mod's `Source/itemdat.cpp` + `itemdat.h` (public repo or the mod's
   source archive; do not rely on its MPQ).
2. Run `tools/itemdat_to_tsv.py`.
3. Save the four files as `<Prefix>_itemdat.tsv`, `<Prefix>_unique_itemdat.tsv`,
   `<Prefix>_item_prefixes.tsv`, `<Prefix>_item_suffixes.tsv`.
4. Add the prefix in `ModDataFileSelection.prefixFor`.

Do not download multi-hundred-megabyte mod packages for this: the source files
are a few hundred kilobytes.
