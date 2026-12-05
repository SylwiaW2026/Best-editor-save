# Remix DevilutionX Editor

Web-based character and save game editor for **DevilutionX**, **Diablo 1**, **Hellfire**, **Middle Earth Mod**, and **VKDMod**, rewritten in React, TypeScript, Vite, and Tailwind CSS.

## Core Features

- **Native Binary MPQ Save Engine (Client-Side)**: Pure TypeScript implementation of Storm MPQ archive parsing/writing, PKWare DCL compression/decompression (`implode` / `explode`), DevilutionX X-SHA-1 codec encryption, and raw `PlayerPack` (1266-byte) editing for `.sv` and `.hsv` save files while preserving untouched MPQ entries and padding bytes.
- **Noctonic DEADitor JSON Compatibility**: Import, export, copy, and paste full Noctonic DEADitor character JSON snapshots.
- **Hero & Progression Editor**: Edit character name, class (`Warrior`, `Rogue`, `Sorcerer`, `Monk`, `Bard`, `Barbarian`), level/XP, gold, dungeon floor, difficulty, game mod, and multiplayer slot configuration (`single_0..3`, `multi_0..3`).
- **Stats, Attributes & Orbs**: Interactive Life and Mana globes, fixed-point HP/Mana sliders (`* 64` binary encoding), Mana Shield toggle, class-capped core attributes, combat ratings, and elemental resistances.
- **Spellbook (32 Spells)**: Search and filter across Fire, Lightning, Arcane, Support, and Hellfire schools with per-spell level sliders and one-click `Max All (15)`.
- **Equipment Paperdoll, Belt & Armory**: 7-slot equipment paperdoll (`Head`, `Torso`, `Main Hand`, `Off Hand`, `Neck`, `Ring 1`, `Ring 2`), 8-slot speed belt, 40-slot backpack with 10x4 `InvGrid` packing, class-recommended loadouts, and searchable multi-mod Armory catalog.
- **MPQ Inspector & Backup Vault**: Inspect MPQ headers, block tables, internal entries, and hex dumps, plus save and restore character snapshots in `localStorage`.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Mobile**: Android (Capacitor)
- **Commands**:
  - `npm run dev` — Start development server on port 3000
  - `npm run lint` — Type-check with `tsc --noEmit`
  - `npm run build` — Build production bundle
