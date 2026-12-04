import React from 'react';
import {
  Heart,
  Shield,
  Dumbbell,
  Wand2,
  Zap,
  Crosshair,
  Flame,
  Bolt,
  Sparkles,
} from 'lucide-react';
import { EquipSlot, HERO_CLASS_CONFIGS } from '../types/diablo';
import { useCharacter } from '../context/CharacterContext';
import { DiabloOrb } from '../components/DiabloOrb';

interface AttributeRowProps {
  label: string;
  value: number;
  maxCap: number;
  accentColor: string;
  icon: React.ReactNode;
  onAdjust: (delta: number) => void;
  onSet: (val: number) => void;
}

const AttributeRow: React.FC<AttributeRowProps> = ({
  label,
  value,
  maxCap,
  accentColor,
  icon,
  onAdjust,
  onSet,
}) => {
  const atCap = value >= maxCap;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[#3B2F2A] last:border-b-0">
      <div className="flex items-center gap-3 min-w-[160px]">
        <div className="w-8 h-8 rounded-lg bg-[#221B18] border border-[#3B2F2A] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold text-[#E8E0D5]">{label}</div>
          <div
            className={`text-[11px] tabular-nums ${atCap ? 'text-[#FFD464]' : 'text-[#A59B93]'}`}
          >
            Cap: {maxCap} ({atCap ? 'MAX' : `${maxCap - value} to max`})
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={300}
          aria-label={label}
          value={value}
          onChange={(e) => onSet(Number(e.target.value) || 0)}
          className="w-16 rounded-md bg-[#0C0908] border border-[#3B2F2A] px-2 py-1 text-center text-sm font-bold font-mono tabular-nums focus:outline-none focus:border-[#E5B044]"
          style={{ color: atCap ? '#FFD464' : accentColor }}
        />

        <div className="flex items-center gap-1">
          {[-5, -1, 1, 5].map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => onAdjust(delta)}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5] tabular-nums transition-colors"
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const StatsScreen: React.FC = () => {
  const {
    character,
    fullHeal,
    toggleManaShield,
    updateLife,
    updateMana,
    modifyStat,
    setStatValue,
  } = useCharacter();

  const clsCfg = HERO_CLASS_CONFIGS[character.heroClass];
  const equipItems = Object.values(character.equipment).filter(
    (x): x is NonNullable<typeof x> => Boolean(x)
  );

  const totalAc =
    equipItems.reduce((acc, it) => acc + it.armorClass, 0) +
    Math.floor(character.dexterity / 5);
  const totalFireRes = Math.min(
    75,
    equipItems.reduce((acc, it) => acc + it.fireResist, 0)
  );
  const totalLightRes = Math.min(
    75,
    equipItems.reduce((acc, it) => acc + it.lightningResist, 0)
  );
  const totalMagicRes = Math.min(
    75,
    equipItems.reduce((acc, it) => acc + it.magicResist, 0)
  );
  const toHit =
    50 +
    Math.floor(character.dexterity / 2) +
    equipItems.reduce((acc, it) => acc + it.toHitBonus, 0);
  const blockChance = character.equipment[EquipSlot.RIGHT_HAND]
    ? Math.min(90, 10 + Math.floor(character.dexterity / 4) + 10)
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Life & Mana Globes + Combat Ratings */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-6">
          <div className="flex items-center justify-around gap-4 py-2">
            <DiabloOrb
              title="Life (HP)"
              currentValue={character.life}
              maxValue={character.maxLife}
              variant="life"
              onClick={fullHeal}
            />

            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={fullHeal}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422] text-[#FFD464] transition-colors"
              >
                <Heart className="w-3.5 h-3.5 text-[#EE3535]" />
                <span>Full Heal</span>
              </button>

              <button
                type="button"
                onClick={toggleManaShield}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  character.manaShieldActive
                    ? 'bg-[#17427C] border-[#5AA1FF] text-white'
                    : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>
                  Mana Shield {character.manaShieldActive ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <DiabloOrb
              title="Mana"
              currentValue={character.mana}
              maxValue={character.maxMana}
              variant="mana"
              onClick={fullHeal}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#3B2F2A]">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#EE3535] font-semibold">Max Life</span>
                <span className="font-mono tabular-nums text-[#E8E0D5]">
                  {character.maxLife}
                </span>
              </div>
              <input
                type="range"
                aria-label="Max Life"
                min={20}
                max={1200}
                value={character.maxLife}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  updateLife(Math.min(character.life, m), m);
                }}
                className="w-full diablo-slider"
                style={{ '--slider-color': '#EE3535' } as React.CSSProperties}
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#5AA1FF] font-semibold">Max Mana</span>
                <span className="font-mono tabular-nums text-[#E8E0D5]">
                  {character.maxMana}
                </span>
              </div>
              <input
                type="range"
                aria-label="Max Mana"
                min={0}
                max={1200}
                value={character.maxMana}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  updateMana(Math.min(character.mana, m), m);
                }}
                className="w-full diablo-slider"
                style={{ '--slider-color': '#5AA1FF' } as React.CSSProperties}
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-5">
          <h2 className="font-display text-base font-bold text-[#E5B044]">
            Combat Ratings & Resistances
          </h2>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-[#221B18] border border-[#3B2F2A] p-3 text-center">
              <Shield className="w-4 h-4 text-[#E5B044] mx-auto mb-1" />
              <div className="text-base font-bold text-[#E8E0D5] tabular-nums">
                {totalAc} AC
              </div>
              <div className="text-[11px] text-[#A59B93]">Armor Class</div>
            </div>
            <div className="rounded-lg bg-[#221B18] border border-[#3B2F2A] p-3 text-center">
              <Crosshair className="w-4 h-4 text-[#E5B044] mx-auto mb-1" />
              <div className="text-base font-bold text-[#E8E0D5] tabular-nums">
                {toHit}%
              </div>
              <div className="text-[11px] text-[#A59B93]">To-Hit Chance</div>
            </div>
            <div className="rounded-lg bg-[#221B18] border border-[#3B2F2A] p-3 text-center">
              <Shield className="w-4 h-4 text-[#5AA1FF] mx-auto mb-1" />
              <div className="text-base font-bold text-[#E8E0D5] tabular-nums">
                {blockChance}%
              </div>
              <div className="text-[11px] text-[#A59B93]">Block Chance</div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#3B2F2A]">
            <p className="text-xs text-[#A59B93] mb-2.5">
              Elemental Resistances (Max 75%)
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div
                className={`rounded-lg bg-[#221B18] border p-3 text-center ${
                  totalFireRes >= 75 ? 'border-[#EE3535]' : 'border-[#3B2F2A]'
                }`}
              >
                <Flame className="w-4 h-4 text-[#EE3535] mx-auto mb-1" />
                <div className="text-sm font-bold text-[#EE3535] tabular-nums">
                  {totalFireRes}%
                </div>
                <div className="text-[10px] text-[#A59B93]">Fire</div>
              </div>
              <div
                className={`rounded-lg bg-[#221B18] border p-3 text-center ${
                  totalLightRes >= 75 ? 'border-[#FFD464]' : 'border-[#3B2F2A]'
                }`}
              >
                <Bolt className="w-4 h-4 text-[#FFD464] mx-auto mb-1" />
                <div className="text-sm font-bold text-[#FFD464] tabular-nums">
                  {totalLightRes}%
                </div>
                <div className="text-[10px] text-[#A59B93]">Lightning</div>
              </div>
              <div
                className={`rounded-lg bg-[#221B18] border p-3 text-center ${
                  totalMagicRes >= 75 ? 'border-[#5AA1FF]' : 'border-[#3B2F2A]'
                }`}
              >
                <Sparkles className="w-4 h-4 text-[#5AA1FF] mx-auto mb-1" />
                <div className="text-sm font-bold text-[#5AA1FF] tabular-nums">
                  {totalMagicRes}%
                </div>
                <div className="text-[10px] text-[#A59B93]">Magic</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Right: Core Attributes */}
      <div className="lg:col-span-7">
        <section className="rounded-xl bg-[#161210] border border-[#9E7422]/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#3B2F2A]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#E5B044]">
                Core Attributes
              </h2>
              <p className="text-xs text-[#A59B93]">
                Base stats stored in PlayerPack ({clsCfg.displayName} class
                caps)
              </p>
            </div>
            <div className="flex items-center gap-2 bg-[#221B18] border border-[#3B2F2A] rounded-lg px-3 py-1.5">
              <span className="text-xs text-[#A59B93]">Unspent Points:</span>
              <input
                type="number"
                min={0}
                max={999}
                aria-label="Unspent Stat Points"
                value={character.statPoints}
                onChange={(e) =>
                  setStatValue('points', Number(e.target.value) || 0)
                }
                className="w-14 bg-[#0C0908] border border-[#3B2F2A] rounded px-1.5 py-0.5 text-center text-sm font-bold font-mono text-[#FFD464] tabular-nums focus:outline-none focus:border-[#E5B044]"
              />
            </div>
          </div>

          <div className="mt-2">
            <AttributeRow
              label="Strength"
              value={character.strength}
              maxCap={clsCfg.maxStrength}
              accentColor="#E5B044"
              icon={<Dumbbell className="w-4 h-4 text-[#E5B044]" />}
              onAdjust={(d) => modifyStat('strength', d)}
              onSet={(v) => setStatValue('strength', v)}
            />
            <AttributeRow
              label="Magic"
              value={character.magic}
              maxCap={clsCfg.maxMagic}
              accentColor="#5AA1FF"
              icon={<Wand2 className="w-4 h-4 text-[#5AA1FF]" />}
              onAdjust={(d) => modifyStat('magic', d)}
              onSet={(v) => setStatValue('magic', v)}
            />
            <AttributeRow
              label="Dexterity"
              value={character.dexterity}
              maxCap={clsCfg.maxDexterity}
              accentColor="#67DE6E"
              icon={<Zap className="w-4 h-4 text-[#67DE6E]" />}
              onAdjust={(d) => modifyStat('dexterity', d)}
              onSet={(v) => setStatValue('dexterity', v)}
            />
            <AttributeRow
              label="Vitality"
              value={character.vitality}
              maxCap={clsCfg.maxVitality}
              accentColor="#EE3535"
              icon={<Heart className="w-4 h-4 text-[#EE3535]" />}
              onAdjust={(d) => modifyStat('vitality', d)}
              onSet={(v) => setStatValue('vitality', v)}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
