import React from 'react';
import { Heart, Copy, Users, User } from 'lucide-react';
import {
  GAME_MOD_CONFIGS,
  GAME_MODS_LIST,
  GameMod,
  HERO_CLASS_CONFIGS,
} from '../types/diablo';
import { useCharacter } from '../context/CharacterContext';

export const WorkspaceToolbar: React.FC = () => {
  const {
    character,
    hasImportedNativeSave,
    importedFilename,
    setGameMod,
    toggleMultiplayer,
    fullHeal,
    getNoctonicJson,
    showMessage,
  } = useCharacter();

  const classCfg = HERO_CLASS_CONFIGS[character.heroClass];
  const modCfg = GAME_MOD_CONFIGS[character.gameMod];
  const targetFile = `${character.isMultiplayer ? 'multi' : 'single'}_${character.multiplayerSlot}.${modCfg.defaultSaveExtension}`;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(getNoctonicJson());
      showMessage('Copied Noctonic DEADitor JSON to clipboard!');
    } catch {
      showMessage('Clipboard copy failed; use Export JSON in Saves & MPQ tab.');
    }
  };

  return (
    <div className="border-b border-[#3B2F2A]/80 bg-[#120E0D]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Compact active character telemetry line */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="font-display font-bold text-sm text-[#FFD464]">
            {character.name}
          </span>
          <span className="text-[#3B2F2A]">•</span>
          <span className="text-[#E8E0D5] tabular-nums">
            Lv {character.level} {classCfg.displayName}
          </span>
          <span className="text-[#3B2F2A]">•</span>
          <span className="text-[#5AA1FF] font-medium">{modCfg.shortName}</span>
          <span className="text-[#3B2F2A]">•</span>
          <span className="font-mono text-[#A59B93]">
            {targetFile}
            {hasImportedNativeSave && importedFilename
              ? ` (from ${importedFilename})`
              : ''}
          </span>
        </div>

        {/* Right: Quick workspace controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Game Mod"
            value={character.gameMod}
            onChange={(e) => setGameMod(e.target.value as GameMod)}
            className="bg-[#221B18] border border-[#3B2F2A] rounded-md px-2.5 py-1.5 text-xs font-medium text-[#E8E0D5] focus:outline-none focus:border-[#E5B044]"
          >
            {GAME_MODS_LIST.map((m) => (
              <option key={m.enumKey} value={m.enumKey}>
                {m.displayName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={toggleMultiplayer}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
              character.isMultiplayer
                ? 'bg-[#751212]/70 border-[#EE3535]/60 text-white'
                : 'bg-[#221B18] border-[#3B2F2A] text-[#A59B93] hover:text-white'
            }`}
          >
            {character.isMultiplayer ? (
              <Users className="w-3.5 h-3.5" />
            ) : (
              <User className="w-3.5 h-3.5" />
            )}
            <span>{character.isMultiplayer ? 'Multiplayer' : 'Single Player'}</span>
          </button>

          <button
            type="button"
            onClick={fullHeal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#751212] text-[#EE3535] transition-colors"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Full Heal</span>
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422]/70 text-[#FFD464] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
};
