import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  DiabloItem,
  DifficultyMode,
  EditorTab,
  EquipSlot,
  GAME_MOD_CONFIGS,
  GameMod,
  HERO_CLASS_CONFIGS,
  HeroCharacter,
  HeroClass,
  MpqHeaderInfo,
  SavedVaultHero,
  levelForXp,
  randomISeed,
  xpForLevel,
} from '../types/diablo';
import { DIABLO_SPELLS_CATALOG } from '../data/spells';
import { getFullRecommendedLoadout } from '../data/armory';
import {
  DEFAULT_VAULT_HEROES,
  createGodlyHero,
  createStarterHero,
} from '../data/presets';
import { fromNoctonicJson, toNoctonicJson } from '../utils/noctonicJson';
import { analyzeMpqHeader, formatHexDump } from '../utils/mpq/mpqArchive';
import {
  decodeHeroFromSaveBytes,
  encodeSaveToMpqBytes,
  parseNativePlayerPack,
} from '../utils/mpq/playerPack';

const VAULT_STORAGE_KEY = 'devilutionx_editor_vault_v1';

interface CharacterContextValue {
  character: HeroCharacter;
  activeTab: EditorTab;
  statusMessage: string | null;
  mpqInfo: MpqHeaderInfo | null;
  hexDump: string | null;
  vault: SavedVaultHero[];
  hasImportedNativeSave: boolean;
  importedFilename: string | null;

  selectTab: (tab: EditorTab) => void;
  showMessage: (msg: string) => void;
  clearStatusMessage: () => void;

  updateName: (name: string) => void;
  updateHeroClass: (heroClass: HeroClass) => void;
  setGameMod: (mod: GameMod) => void;
  setIsMultiplayer: (isMp: boolean) => void;
  toggleMultiplayer: () => void;
  setMultiplayerSlot: (slot: number) => void;
  setUnlockedDifficulties: (nightmare: boolean, hell: boolean) => void;
  updateLevel: (level: number) => void;
  updateExperience: (xp: number) => void;
  updateGold: (gold: number) => void;
  updateDifficulty: (diff: DifficultyMode) => void;
  updateDungeonLevel: (floor: number) => void;
  createNewCharacter: (heroClass: HeroClass, name: string, mod: GameMod) => void;

  modifyStat: (stat: 'strength' | 'magic' | 'dexterity' | 'vitality' | 'points', delta: number) => void;
  setStatValue: (stat: 'strength' | 'magic' | 'dexterity' | 'vitality' | 'points', value: number) => void;
  updateLife: (current: number, max: number) => void;
  updateMana: (current: number, max: number) => void;
  toggleManaShield: () => void;

  setSpellLevel: (spellId: string, level: number) => void;
  maxAllSpells: () => void;
  maxOutAllStats: () => void;
  maxGold: () => void;
  fullHeal: () => void;

  equipItem: (slot: EquipSlot, item: DiabloItem) => void;
  unequipItem: (slot: EquipSlot) => void;
  equipRecommendedLoadout: () => void;
  addItemToInventory: (item: DiabloItem) => void;
  removeItemFromInventory: (itemId: string) => void;
  setBeltSlot: (index: number, item: DiabloItem | null) => void;

  importNoctonicJson: (jsonStr: string) => boolean;
  getNoctonicJson: () => string;
  importSaveBytes: (bytes: Uint8Array, filename: string) => boolean;
  exportSaveMpqBytes: () => Uint8Array;
  inspectImportedSave: () => void;
  inspectBytes: (bytes: Uint8Array) => void;

  saveToVault: (label: string) => void;
  loadFromVault: (vaultItem: SavedVaultHero) => void;
  deleteFromVault: (id: string) => void;
}

const CharacterContext = createContext<CharacterContextValue | null>(null);

function loadInitialVault(): SavedVaultHero[] {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedVaultHero[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_VAULT_HEROES;
}

export const CharacterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [character, setCharacter] = useState<HeroCharacter>(() =>
    createGodlyHero(HeroClass.WARRIOR, 'Aidan')
  );
  const [activeTab, setActiveTab] = useState<EditorTab>(EditorTab.HERO);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Welcome to DevilutionX Hero Editor'
  );
  const [mpqInfo, setMpqInfo] = useState<MpqHeaderInfo | null>(null);
  const [hexDump, setHexDump] = useState<string | null>(null);
  const [vault, setVault] = useState<SavedVaultHero[]>(loadInitialVault);
  const [hasImportedNativeSave, setHasImportedNativeSave] = useState(false);
  const [importedFilename, setImportedFilename] = useState<string | null>(null);

  const importedOriginalSaveRef = useRef<Uint8Array | null>(null);
  const importedRawHeroRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // ignore storage quota errors
    }
  }, [vault]);

  const showMessage = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  const clearStatusMessage = useCallback(() => {
    setStatusMessage(null);
  }, []);

  const selectTab = useCallback((tab: EditorTab) => {
    setActiveTab(tab);
  }, []);

  const updateName = useCallback((name: string) => {
    setCharacter((prev) => ({ ...prev, name: name.slice(0, 15) }));
  }, []);

  const updateHeroClass = useCallback(
    (newClass: HeroClass) => {
      const cfg = HERO_CLASS_CONFIGS[newClass];
      setCharacter((prev) => ({
        ...prev,
        heroClass: newClass,
        strength: Math.max(
          cfg.baseStrength,
          Math.min(prev.strength, cfg.maxStrength)
        ),
        baseStrength: Math.max(
          cfg.baseStrength,
          Math.min(prev.baseStrength, cfg.maxStrength)
        ),
        magic: Math.max(cfg.baseMagic, Math.min(prev.magic, cfg.maxMagic)),
        baseMagic: Math.max(
          cfg.baseMagic,
          Math.min(prev.baseMagic, cfg.maxMagic)
        ),
        dexterity: Math.max(
          cfg.baseDexterity,
          Math.min(prev.dexterity, cfg.maxDexterity)
        ),
        baseDexterity: Math.max(
          cfg.baseDexterity,
          Math.min(prev.baseDexterity, cfg.maxDexterity)
        ),
        vitality: Math.max(
          cfg.baseVitality,
          Math.min(prev.vitality, cfg.maxVitality)
        ),
        baseVitality: Math.max(
          cfg.baseVitality,
          Math.min(prev.baseVitality, cfg.maxVitality)
        ),
      }));
      showMessage(`Class changed to ${cfg.displayName}`);
    },
    [showMessage]
  );

  const setGameMod = useCallback(
    (mod: GameMod) => {
      const modCfg = GAME_MOD_CONFIGS[mod];
      setCharacter((prev) => {
        const clsCfg = HERO_CLASS_CONFIGS[prev.heroClass];
        const nextClass =
          mod === GameMod.VANILLA_DIABLO && clsCfg.isHellfire
            ? HeroClass.WARRIOR
            : prev.heroClass;
        const nextLevel = Math.max(1, Math.min(prev.level, modCfg.maxLevel));
        return {
          ...prev,
          gameMod: mod,
          heroClass: nextClass,
          level: nextLevel,
        };
      });
      showMessage(`Active Mode: ${modCfg.displayName}`);
    },
    [showMessage]
  );

  const setIsMultiplayer = useCallback(
    (isMp: boolean) => {
      setCharacter((prev) => ({ ...prev, isMultiplayer: isMp }));
      showMessage(
        isMp
          ? 'Switched to Multiplayer mode (multi_*.sv)'
          : 'Switched to Single Player mode (single_*.sv)'
      );
    },
    [showMessage]
  );

  const toggleMultiplayer = useCallback(() => {
    setCharacter((prev) => {
      const next = !prev.isMultiplayer;
      showMessage(
        next
          ? 'Switched to Multiplayer mode (multi_*.sv)'
          : 'Switched to Single Player mode (single_*.sv)'
      );
      return { ...prev, isMultiplayer: next };
    });
  }, [showMessage]);

  const setMultiplayerSlot = useCallback(
    (slot: number) => {
      const clamped = Math.max(0, Math.min(3, slot));
      setCharacter((prev) => ({ ...prev, multiplayerSlot: clamped }));
      showMessage(`Character slot set to #${clamped}`);
    },
    [showMessage]
  );

  const setUnlockedDifficulties = useCallback(
    (nightmare: boolean, hell: boolean) => {
      setCharacter((prev) => ({
        ...prev,
        unlockedNightmare: nightmare,
        unlockedHell: hell,
      }));
      showMessage('Multiplayer difficulty unlocks updated');
    },
    [showMessage]
  );

  const updateLevel = useCallback(
    (level: number) => {
      setCharacter((prev) => {
        const maxLvl = GAME_MOD_CONFIGS[prev.gameMod].maxLevel;
        const clamped = Math.max(1, Math.min(maxLvl, Math.floor(level)));
        const calculatedXp = xpForLevel(clamped);
        return { ...prev, level: clamped, experience: calculatedXp };
      });
    },
    []
  );

  const updateExperience = useCallback((xp: number) => {
    const clampedXp = Math.max(0, Math.min(2_000_000_000, Math.floor(xp)));
    const derivedLvl = levelForXp(clampedXp);
    setCharacter((prev) => ({
      ...prev,
      experience: clampedXp,
      level: derivedLvl,
    }));
  }, []);

  const updateGold = useCallback((gold: number) => {
    const clamped = Math.max(0, Math.min(999_999, Math.floor(gold)));
    setCharacter((prev) => ({ ...prev, gold: clamped }));
  }, []);

  const updateDifficulty = useCallback((diff: DifficultyMode) => {
    setCharacter((prev) => ({ ...prev, difficulty: diff }));
  }, []);

  const updateDungeonLevel = useCallback((floor: number) => {
    setCharacter((prev) => ({
      ...prev,
      dungeonLevel: Math.max(0, Math.min(24, Math.floor(floor))),
    }));
  }, []);

  const createNewCharacter = useCallback(
    (heroClass: HeroClass, name: string, mod: GameMod) => {
      importedOriginalSaveRef.current = null;
      importedRawHeroRef.current = null;
      setHasImportedNativeSave(false);
      setImportedFilename(null);

      const clsCfg = HERO_CLASS_CONFIGS[heroClass];
      const effectiveClass = mod === GameMod.VANILLA_DIABLO && clsCfg.isHellfire
        ? HeroClass.WARRIOR
        : heroClass;

      if (effectiveClass !== heroClass) {
        showMessage(`Class forced to Warrior: Hellfire classes are not available in ${GAME_MOD_CONFIGS[mod].displayName}`);
      }

      setCharacter({ ...createStarterHero(effectiveClass, name), gameMod: mod });
      showMessage(
        `Created new ${HERO_CLASS_CONFIGS[effectiveClass].displayName} for ${GAME_MOD_CONFIGS[mod].displayName}`
      );
    },
    [showMessage]
  );

  const modifyStat = useCallback(
    (
      stat: 'strength' | 'magic' | 'dexterity' | 'vitality' | 'points',
      delta: number
    ) => {
      setCharacter((prev) => {
        switch (stat) {
          case 'strength': {
            const val = Math.max(0, Math.min(300, prev.strength + delta));
            return { ...prev, strength: val, baseStrength: val };
          }
          case 'magic': {
            const val = Math.max(0, Math.min(300, prev.magic + delta));
            return { ...prev, magic: val, baseMagic: val };
          }
          case 'dexterity': {
            const val = Math.max(0, Math.min(300, prev.dexterity + delta));
            return { ...prev, dexterity: val, baseDexterity: val };
          }
          case 'vitality': {
            const val = Math.max(0, Math.min(300, prev.vitality + delta));
            return { ...prev, vitality: val, baseVitality: val };
          }
          case 'points': {
            const val = Math.max(0, Math.min(999, prev.statPoints + delta));
            return { ...prev, statPoints: val };
          }
        }
      });
    },
    []
  );

  const setStatValue = useCallback(
    (
      stat: 'strength' | 'magic' | 'dexterity' | 'vitality' | 'points',
      value: number
    ) => {
      setCharacter((prev) => {
        switch (stat) {
          case 'strength': {
            const val = Math.max(0, Math.min(300, Math.floor(value)));
            return { ...prev, strength: val, baseStrength: val };
          }
          case 'magic': {
            const val = Math.max(0, Math.min(300, Math.floor(value)));
            return { ...prev, magic: val, baseMagic: val };
          }
          case 'dexterity': {
            const val = Math.max(0, Math.min(300, Math.floor(value)));
            return { ...prev, dexterity: val, baseDexterity: val };
          }
          case 'vitality': {
            const val = Math.max(0, Math.min(300, Math.floor(value)));
            return { ...prev, vitality: val, baseVitality: val };
          }
          case 'points': {
            const val = Math.max(0, Math.min(999, Math.floor(value)));
            return { ...prev, statPoints: val };
          }
        }
      });
    },
    []
  );

  const updateLife = useCallback((current: number, max: number) => {
    const c = Math.max(1, Math.min(1500, Math.floor(current)));
    const m = Math.max(1, Math.min(1500, Math.floor(max)));
    setCharacter((prev) => ({
      ...prev,
      life: Math.min(c, m),
      maxLife: m,
      baseLife: m,
    }));
  }, []);

  const updateMana = useCallback((current: number, max: number) => {
    const c = Math.max(0, Math.min(1500, Math.floor(current)));
    const m = Math.max(0, Math.min(1500, Math.floor(max)));
    setCharacter((prev) => ({
      ...prev,
      mana: Math.min(c, m),
      maxMana: m,
      baseMana: m,
    }));
  }, []);

  const toggleManaShield = useCallback(() => {
    setCharacter((prev) => {
      const next = !prev.manaShieldActive;
      showMessage(`Mana Shield ${next ? 'Activated' : 'Deactivated'}`);
      return { ...prev, manaShieldActive: next };
    });
  }, [showMessage]);

  const setSpellLevel = useCallback((spellId: string, level: number) => {
    setCharacter((prev) => {
      const nextSpells = { ...prev.spellLevels };
      if (level <= 0) {
        delete nextSpells[spellId];
      } else {
        nextSpells[spellId] = Math.max(1, Math.min(15, Math.floor(level)));
      }
      return { ...prev, spellLevels: nextSpells };
    });
  }, []);

  const maxAllSpells = useCallback(() => {
    const allSpells: Record<string, number> = {};
    for (const s of DIABLO_SPELLS_CATALOG) {
      allSpells[s.id] = 15;
    }
    setCharacter((prev) => ({ ...prev, spellLevels: allSpells }));
    showMessage(
      `All ${DIABLO_SPELLS_CATALOG.length} Diablo & Hellfire Spells set to Level 15!`
    );
  }, [showMessage]);

  const maxOutAllStats = useCallback(() => {
    setCharacter((prev) => {
      const cfg = HERO_CLASS_CONFIGS[prev.heroClass];
      showMessage(`Stats maxed to class limits (${cfg.displayName})!`);
      return {
        ...prev,
        strength: cfg.maxStrength,
        baseStrength: cfg.maxStrength,
        magic: cfg.maxMagic,
        baseMagic: cfg.maxMagic,
        dexterity: cfg.maxDexterity,
        baseDexterity: cfg.maxDexterity,
        vitality: cfg.maxVitality,
        baseVitality: cfg.maxVitality,
        statPoints: 25,
      };
    });
  }, [showMessage]);

  const maxGold = useCallback(() => {
    setCharacter((prev) => ({ ...prev, gold: 999_999 }));
    showMessage('Gold set to 999,999!');
  }, [showMessage]);

  const fullHeal = useCallback(() => {
    setCharacter((prev) => ({
      ...prev,
      life: prev.maxLife,
      mana: prev.maxMana,
    }));
    showMessage('Hit Points and Mana fully restored!');
  }, [showMessage]);

  const equipItem = useCallback(
    (slot: EquipSlot, item: DiabloItem) => {
      setCharacter((prev) => {
        const previous = prev.equipment[slot];
        const isFromInventory = prev.inventory.some((it) => it.id === item.id);
        let inventory = isFromInventory
          ? prev.inventory.filter((it) => it.id !== item.id)
          : [...prev.inventory];

        if (previous) {
          const previousAlreadyStored =
            inventory.some((it) => it.id === previous.id);
          if (!previousAlreadyStored && inventory.length < 40) {
            inventory = [...inventory, previous];
          }
        }

        return {
          ...prev,
          equipment: {
            ...prev.equipment,
            [slot]: { ...item, iSeed: item.iSeed || randomISeed(), defaultSlot: slot },
          },
          inventory,
        };
      });
      showMessage(`Equipped ${item.name} in ${slot.replace('_', ' ')}`);
    },
    [showMessage]
  );

  const unequipItem = useCallback(
    (slot: EquipSlot) => {
      setCharacter((prev) => {
        const item = prev.equipment[slot];
        if (!item) return prev;
        if (prev.inventory.length >= 40) {
          showMessage('Backpack is full (40/40 slots); item was not unequipped');
          return prev;
        }
        const nextEquip = { ...prev.equipment };
        delete nextEquip[slot];
        const nextInv = [...prev.inventory, item];
        showMessage(`Unequipped ${slot.replace('_', ' ')} to backpack`);
        return { ...prev, equipment: nextEquip, inventory: nextInv };
      });
    },
    [showMessage]
  );

  const equipRecommendedLoadout = useCallback(() => {
    setCharacter((prev) => {
      const loadout = getFullRecommendedLoadout(prev.heroClass, prev.gameMod);
      for (const [slot, item] of Object.entries(loadout)) {
        if (item) {
          loadout[slot as EquipSlot] = {
            ...item,
            iSeed: randomISeed(),
            defaultSlot: slot as EquipSlot,
          };
        }
      }
      const count = Object.keys(loadout).length;
      showMessage(
        `Equipped recommended loadout for ${HERO_CLASS_CONFIGS[prev.heroClass].displayName} (${count} items)`
      );
      return { ...prev, equipment: loadout };
    });
  }, [showMessage]);

  const addItemToInventory = useCallback(
    (item: DiabloItem) => {
      setCharacter((prev) => {
        if (prev.inventory.length >= 40) {
          showMessage('Backpack is full (40/40 slots)!');
          return prev;
        }
        const uniqueCopy: DiabloItem = {
          ...item,
          id: `${item.id}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
          iSeed: randomISeed(),
        };
        showMessage(`Added ${item.name} to Backpack`);
        return { ...prev, inventory: [...prev.inventory, uniqueCopy] };
      });
    },
    [showMessage]
  );

  const removeItemFromInventory = useCallback(
    (itemId: string) => {
      setCharacter((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((it) => it.id !== itemId),
      }));
      showMessage('Item removed from Backpack');
    },
    [showMessage]
  );

  const setBeltSlot = useCallback((index: number, item: DiabloItem | null) => {
    if (index < 0 || index > 7) return;
    setCharacter((prev) => {
      const nextBelt = [...prev.belt];
      nextBelt[index] = item;
      return { ...prev, belt: nextBelt };
    });
  }, []);

  const importNoctonicJson = useCallback(
    (jsonStr: string): boolean => {
      try {
        const loaded = fromNoctonicJson(jsonStr);
        importedOriginalSaveRef.current = null;
        importedRawHeroRef.current = null;
        setHasImportedNativeSave(false);
        setImportedFilename(null);
        setCharacter(loaded);
        showMessage(
          `Successfully imported character: ${loaded.name} (Lv ${loaded.level} ${HERO_CLASS_CONFIGS[loaded.heroClass].displayName})`
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showMessage(`JSON Parse error: ${msg}`);
        return false;
      }
    },
    [showMessage]
  );

  const getNoctonicJson = useCallback((): string => {
    return toNoctonicJson(character);
  }, [character]);

  const inspectBytes = useCallback((bytes: Uint8Array) => {
    setMpqInfo(analyzeMpqHeader(bytes));
    setHexDump(formatHexDump(bytes, 32));
  }, []);

  const importSaveBytes = useCallback(
    (bytes: Uint8Array, filename: string): boolean => {
      try {
        if (bytes.length === 0) {
          throw new Error('Selected save file is empty (0 bytes).');
        }
        const { rawHero, isMultiplayer, isHellfire } = decodeHeroFromSaveBytes(
          bytes,
          filename
        );
        importedOriginalSaveRef.current = bytes.slice();
        importedRawHeroRef.current = rawHero.slice();
        setHasImportedNativeSave(true);
        setImportedFilename(filename);

        setCharacter((prev) => {
          const parsed = parseNativePlayerPack(rawHero, prev);
          const slotMatch = filename.match(/_(\d)\.(?:sv|hsv)$/i);
          const parsedSlot = slotMatch
            ? Math.max(0, Math.min(3, Number(slotMatch[1])))
            : prev.multiplayerSlot;
          return {
            ...parsed,
            isMultiplayer,
            multiplayerSlot: parsedSlot,
            gameMod: isHellfire ? GameMod.HELLFIRE : parsed.gameMod,
          };
        });

        inspectBytes(bytes);
        showMessage(`Successfully imported ${filename} (${bytes.length} bytes)`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        inspectBytes(bytes);
        showMessage(`Import failed: ${msg}`);
        return false;
      }
    },
    [inspectBytes, showMessage]
  );

  const exportSaveMpqBytes = useCallback((): Uint8Array => {
    const { mpqBytes, patchedRawHero } = encodeSaveToMpqBytes(
      importedOriginalSaveRef.current,
      importedRawHeroRef.current,
      character
    );
    if (!mpqBytes || mpqBytes.length === 0) {
      throw new Error('Save generation resulted in empty payload (0 bytes).');
    }
    importedOriginalSaveRef.current = mpqBytes.slice();
    importedRawHeroRef.current = patchedRawHero.slice();
    inspectBytes(mpqBytes);
    return mpqBytes;
  }, [character, inspectBytes]);

  const inspectImportedSave = useCallback(() => {
    const original = importedOriginalSaveRef.current;
    if (!original || original.length === 0) {
      // Analyze generated MPQ preview if no save imported yet
      const { mpqBytes } = encodeSaveToMpqBytes(null, null, character);
      inspectBytes(mpqBytes);
      showMessage('Analyzed generated DevilutionX MPQ container preview');
      return;
    }
    inspectBytes(original);
    showMessage('Analyzed imported MPQ archive');
  }, [character, inspectBytes, showMessage]);

  const saveToVault = useCallback(
    (label: string) => {
      const cleanLabel = label.trim()
        ? label.trim()
        : `${character.name} (Lv ${character.level})`;
      const newVaultItem: SavedVaultHero = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `vault_${Date.now()}`,
        label: cleanLabel,
        character: JSON.parse(JSON.stringify(character)) as HeroCharacter,
        timestamp: new Date().toLocaleDateString(),
      };
      setVault((prev) => [newVaultItem, ...prev]);
      showMessage(`Saved snapshot "${cleanLabel}" to Vault`);
    },
    [character, showMessage]
  );

  const loadFromVault = useCallback(
    (vaultItem: SavedVaultHero) => {
      setCharacter(JSON.parse(JSON.stringify(vaultItem.character)) as HeroCharacter);
      showMessage(`Loaded "${vaultItem.label}" from Vault`);
    },
    [showMessage]
  );

  const deleteFromVault = useCallback(
    (id: string) => {
      setVault((prev) => prev.filter((item) => item.id !== id));
      showMessage('Snapshot removed from Vault');
    },
    [showMessage]
  );

  return (
    <CharacterContext.Provider
      value={{
        character,
        activeTab,
        statusMessage,
        mpqInfo,
        hexDump,
        vault,
        hasImportedNativeSave,
        importedFilename,
        selectTab,
        showMessage,
        clearStatusMessage,
        updateName,
        updateHeroClass,
        setGameMod,
        setIsMultiplayer,
        toggleMultiplayer,
        setMultiplayerSlot,
        setUnlockedDifficulties,
        updateLevel,
        updateExperience,
        updateGold,
        updateDifficulty,
        updateDungeonLevel,
        createNewCharacter,
        modifyStat,
        setStatValue,
        updateLife,
        updateMana,
        toggleManaShield,
        setSpellLevel,
        maxAllSpells,
        maxOutAllStats,
        maxGold,
        fullHeal,
        equipItem,
        unequipItem,
        equipRecommendedLoadout,
        addItemToInventory,
        removeItemFromInventory,
        setBeltSlot,
        importNoctonicJson,
        getNoctonicJson,
        importSaveBytes,
        exportSaveMpqBytes,
        inspectImportedSave,
        inspectBytes,
        saveToVault,
        loadFromVault,
        deleteFromVault,
      }}
    >
      {children}
    </CharacterContext.Provider>
  );
};

export function useCharacter(): CharacterContextValue {
  const ctx = useContext(CharacterContext);
  if (!ctx) {
    throw new Error('useCharacter must be used within CharacterProvider');
  }
  return ctx;
}
ithin CharacterProvider');
  }
  return ctx;
}
