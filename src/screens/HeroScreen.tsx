import React, { useState } from 'react';
import {
  Shield,
  Crosshair,
  Wand2,
  Dumbbell,
  Music,
  Axe,
  Puzzle,
  Users,
  Zap,
  Coins,
  MapPin,
  PlusCircle,
} from 'lucide-react';
import {
  DifficultyMode,
  GAME_MOD_CONFIGS,
  GAME_MODS_LIST,
  GameMod,
  HERO_CLASSES_LIST,
  HERO_CLASS_CONFIGS,
  HeroClass,
  getHeroRoleTitle,
  xpForLevel,
} from '../types/diablo';
import { useCharacter } from '../context/CharacterContext';

function ClassCrest({ heroClass }: { heroClass: HeroClass }) {
  const cls = 'w-7 h-7 text-[#FFD464]';
  switch (heroClass) {
    case HeroClass.WARRIOR:
      return <Shield className={cls} />;
    case HeroClass.ROGUE:
      return <Crosshair className={cls} />;
    case HeroClass.SORCERER:
      return <Wand2 className={cls} />;
    case HeroClass.MONK:
      return <Dumbbell className={cls} />;
    case HeroClass.BARD:
      return <Music className={cls} />;
    case HeroClass.BARBARIAN:
      return <Axe className={cls} />;
  }
}

function getFloorName(floor: number, mod: GameMod): string {
  if (mod === GameMod.MIDDLE_EARTH) {
    if (floor === 0) return 'Rivendell Sanctuary';
    if (floor <= 4) return `Bree & Barrow-downs (Level ${floor})`;
    if (floor <= 8) return `Mines of Moria (Level ${floor})`;
    if (floor <= 12) return `Isengard Deep (Level ${floor})`;
    if (floor <= 16) return `Barad-dûr & Mount Doom (Level ${floor})`;
    return `Cirith Ungol (Level ${floor})`;
  }
  if (floor === 0) return 'Town of Tristram';
  if (floor <= 4) return `Cathedral (Level ${floor})`;
  if (floor <= 8) return `Catacombs (Level ${floor})`;
  if (floor <= 12) return `Caves (Level ${floor})`;
  if (floor <= 16) return `Hell (Level ${floor})`;
  if (floor <= 20) return `Crypt (Hellfire Level ${floor - 16})`;
  return `Hive (Hellfire Level ${floor - 20})`;
}

export const HeroScreen: React.FC = () => {
  const {
    character,
    updateName,
    updateHeroClass,
    setGameMod,
    setIsMultiplayer,
    setMultiplayerSlot,
    setUnlockedDifficulties,
    maxOutAllStats,
    maxAllSpells,
    maxGold,
    updateLevel,
    updateGold,
    updateDifficulty,
    updateDungeonLevel,
    createNewCharacter,
  } = useCharacter();

  const [showNewHeroConfirm, setShowNewHeroConfirm] = useState(false);

  const modCfg = GAME_MOD_CONFIGS[character.gameMod];
  const classCfg = HERO_CLASS_CONFIGS[character.heroClass];
  const roleTitle = getHeroRoleTitle(character.heroClass, character.gameMod);

  const availableClasses =
    character.gameMod === GameMod.VANILLA_DIABLO
      ? HERO_CLASSES_LIST.filter((c) => !c.isHellfire)
      : HERO_CLASSES_LIST;

  const maxLvl = modCfg.maxLevel;
  const currentBaseXp = xpForLevel(character.level);
  const nextBaseXp =
    character.level < maxLvl
      ? xpForLevel(character.level + 1)
      : character.experience;
  const xpDiff = nextBaseXp - currentBaseXp;
  const xpProgress =
    character.level < maxLvl && xpDiff > 0
      ? Math.max(
          0,
          Math.min(100, ((character.experience - currentBaseXp) / xpDiff) * 100)
        )
      : character.experience >= xpForLevel(maxLvl)
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              ((character.experience - xpForLevel(maxLvl - 1)) /
                (xpForLevel(maxLvl) - xpForLevel(maxLvl - 1))) *
                100
            )
          );

  return (
    <div className="space-y-6">
      {/* Hero Banner Card */}
      <section
        className={`rounded-xl bg-[#221B18] border p-5 sm:p-6 ${
          modCfg.isMod ? 'border-[#EE3535]/70' : 'border-[#E5B044]/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#2C221F] border border-[#3B2F2A] flex items-center justify-center shrink-0">
              <ClassCrest heroClass={character.heroClass} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-[#FFD464]">
                  {character.name || 'Unnamed Hero'}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                    character.isMultiplayer
                      ? 'bg-[#751212] text-white'
                      : 'bg-[#3B2F2A] text-[#E8E0D5]'
                  }`}
                >
                  {character.isMultiplayer ? 'Multiplayer' : 'Single Player'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                    character.difficulty === 'Hell'
                      ? 'bg-[#751212] text-white'
                      : 'bg-[#2C221F] text-[#E5B044]'
                  }`}
                >
                  {character.difficulty}
                </span>
              </div>
              <p className="text-sm text-[#A59B93] mt-1">
                Level{' '}
                <span className="text-[#E8E0D5] font-semibold tabular-nums">
                  {character.level}
                </span>{' '}
                {classCfg.displayName} · {roleTitle} ·{' '}
                <span className="text-[#5AA1FF]">{modCfg.displayName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!showNewHeroConfirm ? (
              <button
                type="button"
                onClick={() => setShowNewHeroConfirm(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#161210] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5] transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 text-[#E5B044]" />
                <span>Reset Starter Hero</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-[#161210] border border-[#751212] rounded-lg px-3 py-1.5">
                <span className="text-xs text-[#E8E0D5]">Reset to Lv 1?</span>
                <button
                  type="button"
                  onClick={() => {
                    createNewCharacter(
                      character.heroClass,
                      character.name || 'Hero',
                      character.gameMod
                    );
                    setShowNewHeroConfirm(false);
                  }}
                  className="px-2 py-1 rounded text-xs font-bold bg-[#751212] text-white hover:bg-[#C82323]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewHeroConfirm(false)}
                  className="px-2 py-1 rounded text-xs text-[#A59B93] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-column responsive grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols on desktop) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Identity & Class */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-5">
            <h2 className="font-display text-base font-bold text-[#E5B044]">
              Hero Identity & Class
            </h2>

            <div>
              <label
                htmlFor="hero-name-input"
                className="block text-xs font-medium text-[#A59B93] mb-1.5"
              >
                Character Name (max 15 ASCII chars)
              </label>
              <input
                id="hero-name-input"
                type="text"
                maxLength={15}
                value={character.name}
                onChange={(e) => updateName(e.target.value)}
                className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] px-3.5 py-2.5 text-sm text-[#E8E0D5] focus:outline-none focus:border-[#E5B044]"
                placeholder="Enter character name"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#A59B93]">
                  Hero Class ({modCfg.shortName})
                </span>
                {character.gameMod === GameMod.VANILLA_DIABLO && (
                  <span className="text-[11px] text-[#A59B93]">
                    Vanilla supports Warrior, Rogue, Sorcerer
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {availableClasses.map((cls) => {
                  const selected = character.heroClass === cls.enumKey;
                  return (
                    <button
                      key={cls.enumKey}
                      type="button"
                      onClick={() => updateHeroClass(cls.enumKey)}
                      className={`px-3 py-2.5 rounded-lg text-left border transition-colors ${
                        selected
                          ? 'bg-[#751212] border-[#EE3535] text-white'
                          : 'bg-[#221B18] border-[#3B2F2A] text-[#E8E0D5] hover:border-[#9E7422]'
                      }`}
                    >
                      <div className="text-xs font-bold">{cls.displayName}</div>
                      <div
                        className={`text-[10px] truncate ${selected ? 'text-white/80' : 'text-[#A59B93]'}`}
                      >
                        {getHeroRoleTitle(cls.enumKey, character.gameMod)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Level & Experience */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#E5B044]">
                Level & Experience
              </h2>
              <span className="text-sm font-bold text-[#FFD464] tabular-nums">
                Level {character.level} / {maxLvl}
              </span>
            </div>

            <input
              type="range"
              aria-label="Character Level"
              min={1}
              max={maxLvl}
              value={character.level}
              onChange={(e) => updateLevel(Number(e.target.value))}
              className="w-full diablo-slider"
              style={{ '--slider-color': '#FFD464' } as React.CSSProperties}
            />

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#A59B93]">
                Current XP:{' '}
                <span className="text-[#E8E0D5] font-mono">
                  {character.experience.toLocaleString()}
                </span>
              </span>
              <span className="text-[#9E7422]">
                Next Level:{' '}
                <span className="font-mono">{nextBaseXp.toLocaleString()}</span>
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#2C221F] overflow-hidden">
              <div
                className="h-full bg-[#E5B044] transition-all duration-200"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
          </section>

          {/* Gold & Dungeon Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#FFD464]" />
                <h2 className="font-display text-base font-bold text-[#E5B044]">
                  Gold & Treasure
                </h2>
              </div>

              <div>
                <label
                  htmlFor="gold-input"
                  className="block text-xs text-[#A59B93] mb-1.5"
                >
                  Gold in Purse (max 999,999)
                </label>
                <input
                  id="gold-input"
                  type="number"
                  min={0}
                  max={999999}
                  value={character.gold}
                  onChange={(e) => updateGold(Number(e.target.value) || 0)}
                  className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] px-3 py-2 text-sm font-mono tabular-nums text-[#FFD464] focus:outline-none focus:border-[#E5B044]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => updateGold(character.gold + 10000)}
                  className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5]"
                >
                  +10k
                </button>
                <button
                  type="button"
                  onClick={() => updateGold(character.gold + 50000)}
                  className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5]"
                >
                  +50k
                </button>
                <button
                  type="button"
                  onClick={maxGold}
                  className="px-2 py-1.5 rounded-md text-xs font-bold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422] text-[#FFD464]"
                >
                  Max 999k
                </button>
              </div>
            </section>

            <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#EE3535]" />
                <h2 className="font-display text-base font-bold text-[#E5B044]">
                  Location & Difficulty
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['Normal', 'Nightmare', 'Hell'] as DifficultyMode[]).map(
                  (diff) => {
                    const active = character.difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => updateDifficulty(diff)}
                        className={`py-1.5 px-2 rounded-md text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#751212] border-[#EE3535] text-white'
                            : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
                        }`}
                      >
                        {diff}
                      </button>
                    );
                  }
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#A59B93]">Dungeon Floor</span>
                  <span className="text-[#E8E0D5] font-medium">
                    {getFloorName(character.dungeonLevel, character.gameMod)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Dungeon Floor"
                  min={0}
                  max={24}
                  value={character.dungeonLevel}
                  onChange={(e) => updateDungeonLevel(Number(e.target.value))}
                  className="w-full diablo-slider"
                  style={{ '--slider-color': '#EE3535' } as React.CSSProperties}
                />
              </div>
            </section>
          </div>
        </div>

        {/* Right Column (5 cols on desktop) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Game Mod & Engine Mode */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Puzzle className="w-4 h-4 text-[#FFD464]" />
                <h2 className="font-display text-base font-bold text-[#FFD464]">
                  Game Mod & Engine
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#E5B044]">
                {modCfg.shortName}
              </span>
            </div>

            <p className="text-xs text-[#A59B93] leading-relaxed">
              {modCfg.description}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {GAME_MODS_LIST.map((m) => {
                const selected = character.gameMod === m.enumKey;
                return (
                  <button
                    key={m.enumKey}
                    type="button"
                    onClick={() => setGameMod(m.enumKey)}
                    className={`p-3 rounded-lg text-left border transition-colors ${
                      selected
                        ? 'bg-[#751212] border-[#EE3535] text-white'
                        : 'bg-[#221B18] border-[#3B2F2A] text-[#E8E0D5] hover:border-[#9E7422]'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.shortName}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${selected ? 'text-white/80' : 'text-[#A59B93]'}`}
                    >
                      .{m.defaultSaveExtension} · Cap Lv {m.maxLevel}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Multiplayer Settings */}
          <section
            className={`rounded-xl bg-[#161210] border p-5 space-y-4 ${
              character.isMultiplayer
                ? 'border-[#EE3535]/70'
                : 'border-[#3B2F2A]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#EE3535]" />
                <h2 className="font-display text-base font-bold text-[#E8E0D5]">
                  Multiplayer Settings
                </h2>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={character.isMultiplayer}
                  onChange={(e) => setIsMultiplayer(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-[#2C221F] peer-checked:bg-[#751212] rounded-full relative transition-colors border border-[#3B2F2A] peer-checked:border-[#EE3535]">
                  <span
                    className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-[#E8E0D5] transition-transform ${
                      character.isMultiplayer ? 'translate-x-5' : ''
                    }`}
                  />
                </div>
                <span className="text-xs font-semibold text-[#E8E0D5]">
                  {character.isMultiplayer ? 'MP' : 'SP'}
                </span>
              </label>
            </div>

            <p className="text-xs text-[#A59B93]">
              Target archive:{' '}
              <span className="font-mono text-[#FFD464]">
                {character.isMultiplayer ? 'multi' : 'single'}_
                {character.multiplayerSlot}.{modCfg.defaultSaveExtension}
              </span>
            </p>

            <div>
              <span className="block text-xs text-[#A59B93] mb-2">
                Character Slot (0 – 3)
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((slot) => {
                  const selected = character.multiplayerSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setMultiplayerSlot(slot)}
                      className={`py-1.5 rounded-md text-xs font-bold border transition-colors ${
                        selected
                          ? 'bg-[#751212] border-[#EE3535] text-white'
                          : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
                      }`}
                    >
                      Slot #{slot}
                    </button>
                  );
                })}
              </div>
            </div>

            {character.isMultiplayer && (
              <div className="pt-2 border-t border-[#3B2F2A] space-y-2">
                <label className="flex items-center gap-2.5 text-xs text-[#E8E0D5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={character.unlockedNightmare}
                    onChange={(e) =>
                      setUnlockedDifficulties(
                        e.target.checked,
                        character.unlockedHell
                      )
                    }
                    className="accent-[#C82323] rounded"
                  />
                  <span>Unlock Nightmare (bypasses Lv 20 gate)</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-[#E8E0D5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={character.unlockedHell}
                    onChange={(e) =>
                      setUnlockedDifficulties(
                        character.unlockedNightmare,
                        e.target.checked
                      )
                    }
                    className="accent-[#C82323] rounded"
                  />
                  <span>Unlock Hell (bypasses Lv 30 gate)</span>
                </label>
              </div>
            )}
          </section>

          {/* DevilutionX Quick Boosts */}
          <section className="rounded-xl bg-[#161210] border border-[#751212] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#EE3535]" />
              <h2 className="font-display text-base font-bold text-[#EE3535]">
                DevilutionX Quick Boosts
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={maxOutAllStats}
                className="px-3 py-2.5 rounded-lg text-xs font-bold bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#9E7422]/60 text-[#FFD464] transition-colors"
              >
                Max Stats
              </button>
              <button
                type="button"
                onClick={maxAllSpells}
                className="px-3 py-2.5 rounded-lg text-xs font-bold bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#17427C] text-[#5AA1FF] transition-colors"
              >
                All Spells 15
              </button>
              <button
                type="button"
                onClick={maxGold}
                className="px-3 py-2.5 rounded-lg text-xs font-bold bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#3B2F2A] text-[#E5B044] transition-colors"
              >
                999k Gold
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
