import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Wand2, X } from 'lucide-react';
import { SPELL_SCHOOL_LABELS, SpellSchool } from '../types/diablo';
import { DIABLO_SPELLS_CATALOG } from '../data/spells';
import { useCharacter } from '../context/CharacterContext';

const SCHOOL_COLORS: Record<
  SpellSchool,
  { text: string; border: string; slider: string }
> = {
  [SpellSchool.FIRE]: {
    text: 'text-[#EE3535]',
    border: 'border-[#EE3535]/50',
    slider: '#EE3535',
  },
  [SpellSchool.LIGHTNING]: {
    text: 'text-[#FFD464]',
    border: 'border-[#FFD464]/50',
    slider: '#FFD464',
  },
  [SpellSchool.ARCANE]: {
    text: 'text-[#5AA1FF]',
    border: 'border-[#5AA1FF]/50',
    slider: '#5AA1FF',
  },
  [SpellSchool.FORBIDDEN]: {
    text: 'text-[#C062FF]',
    border: 'border-[#C062FF]/50',
    slider: '#C062FF',
  },
  [SpellSchool.HELLFIRE]: {
    text: 'text-[#FF8E3D]',
    border: 'border-[#FF8E3D]/50',
    slider: '#FF8E3D',
  },
};

export const SpellsScreen: React.FC = () => {
  const { character, setSpellLevel, maxAllSpells } = useCharacter();
  const [selectedSchool, setSelectedSchool] = useState<SpellSchool | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSpells = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DIABLO_SPELLS_CATALOG.filter((spell) => {
      if (selectedSchool && spell.school !== selectedSchool) return false;
      if (!q) return true;
      return (
        spell.name.toLowerCase().includes(q) ||
        spell.description.toLowerCase().includes(q)
      );
    });
  }, [selectedSchool, searchQuery]);

  const learnedCount = Object.values(character.spellLevels).filter(
    (lvl) => lvl > 0
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-xl bg-[#161210] border border-[#17427C] p-5 space-y-4">
        <p className="text-xs text-yellow-500 mb-2">
          Uwaga: Poziomy czarów Hellfire (Ring of Fire, Warp itp.) nie są obecnie
          zapisywane w plikach MPQ (wymaga poprawki silnika).
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#5AA1FF]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#5AA1FF]">
                Diablo & Hellfire Spellbook
              </h2>
              <p className="text-xs text-[#A59B93] tabular-nums">
                {learnedCount} / {DIABLO_SPELLS_CATALOG.length} spells memorized
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={maxAllSpells}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#17427C] hover:bg-[#2D7BDE] text-white transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Max All (15)</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#A59B93] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search spells (e.g. Apocalypse, Fire Wall, Teleport)..."
            className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] pl-9 pr-9 py-2 text-sm text-[#E8E0D5] placeholder:text-[#A59B93]/60 focus:outline-none focus:border-[#2D7BDE]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A59B93] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSchool(null)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
              selectedSchool === null
                ? 'bg-[#17427C] border-[#5AA1FF] text-white'
                : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
            }`}
          >
            All ({DIABLO_SPELLS_CATALOG.length})
          </button>
          {Object.values(SpellSchool).map((school) => {
            const count = DIABLO_SPELLS_CATALOG.filter(
              (s) => s.school === school
            ).length;
            const active = selectedSchool === school;
            return (
              <button
                key={school}
                type="button"
                onClick={() => setSelectedSchool(active ? null : school)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#17427C] border-[#5AA1FF] text-white'
                    : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
                }`}
              >
                {SPELL_SCHOOL_LABELS[school]} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Spells Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredSpells.map((spell) => {
          const level = character.spellLevels[spell.id] ?? 0;
          const colors = SCHOOL_COLORS[spell.school];

          return (
            <div
              key={spell.id}
              className={`rounded-xl bg-[#161210] border p-4 space-y-3 transition-colors ${
                level > 0 ? colors.border : 'border-[#3B2F2A]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3
                      className={`text-sm font-bold ${
                        level > 0 ? colors.text : 'text-[#E8E0D5]'
                      }`}
                    >
                      {spell.name}
                    </h3>
                    <span className="text-[11px] text-[#A59B93] tabular-nums">
                      Mana {spell.manaCost}
                    </span>
                  </div>
                  <p className="text-xs text-[#A59B93] mt-0.5 leading-relaxed">
                    {spell.description}
                  </p>
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold tabular-nums shrink-0 ${
                    level === 15
                      ? 'bg-[#2C221F] text-[#FFD464]'
                      : level > 0
                        ? 'bg-[#221B18] text-[#E8E0D5]'
                        : 'bg-[#221B18] text-[#A59B93]'
                  }`}
                >
                  {level > 0 ? `Lv ${level}` : 'Unlearned'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label={`${spell.name} Level`}
                  min={0}
                  max={15}
                  value={level}
                  onChange={(e) =>
                    setSpellLevel(spell.id, Number(e.target.value))
                  }
                  className="flex-1 diablo-slider"
                  style={{ '--slider-color': colors.slider } as React.CSSProperties}
                />

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSpellLevel(spell.id, Math.max(0, level - 1))
                    }
                    className="w-7 h-7 rounded bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-xs font-bold text-[#E8E0D5]"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSpellLevel(spell.id, Math.min(15, level + 1))
                    }
                    className="w-7 h-7 rounded bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-xs font-bold text-[#E8E0D5]"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpellLevel(spell.id, 15)}
                    className="px-2 h-7 rounded bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#9E7422]/60 text-xs font-bold text-[#FFD464]"
                  >
                    15
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
