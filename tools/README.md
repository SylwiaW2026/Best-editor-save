# Mod item data (TSV)

`app/src/main/assets/mod_data/` holds the item tables the editor reads. Each game
mode has its own file prefix, chosen in `ModDataFileSelection`:

| Game mode | Files |
| --- | --- |
| Diablo 1, Hellfire | `DevilutionX_itemdat.tsv`, `DevilutionX unique_itemdat.tsv`, `DevilutionX item_prefixes.tsv`, `DevilutionX item_suffixes.tsv` |
| Middle Earth | `MiddleEarth_itemdat.tsv`, `MiddleEarth_unique_itemdat.tsv`, `MiddleEarth_item_prefixes.tsv`, `MiddleEarth_item_suffixes.tsv` |
| VKDMod | `VKDMod_*` — not present yet, the loader falls back to the DevilutionX tables and reports it in `loadErrors` |

## Where the data comes from

Item tables are **code, not MPQ content**: in Diablo and in DevilutionX-based mods
the item, unique and affix tables live in `Source/itemdat.cpp`. The MPQ holds
graphics, sounds and levels, so unpacking a mod's MPQ does not yield
`items.tsv`/`uniqueitems.tsv`. The tables are generated from the mod's source:

- Middle Earth: https://github.com/DakkJaniels/DevilutionX-MiddleEarthMod
  commit `aac82a9c1832` (2023-04-05), files `Source/itemdat.cpp` + `Source/itemdat.h`.

## Regenerating the TSVs

```sh
curl -sL -o /tmp/me_itemdat.cpp https://raw.githubusercontent.com/DakkJaniels/DevilutionX-MiddleEarthMod/aac82a9c1832/Source/itemdat.cpp
curl -sL -o /tmp/me_itemdat.h   https://raw.githubusercontent.com/DakkJaniels/DevilutionX-MiddleEarthMod/aac82a9c1832/Source/itemdat.h
python3 tools/itemdat_to_tsv.py /tmp/me_itemdat.cpp /tmp/me_out
```

Then copy `items.tsv` → `MiddleEarth_itemdat.tsv`, `uniqueitems.tsv` →
`MiddleEarth_unique_itemdat.tsv`, `prefixes.tsv` →
`MiddleEarth_item_prefixes.tsv`, `suffixes.tsv` →
`MiddleEarth_item_suffixes.tsv`.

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
