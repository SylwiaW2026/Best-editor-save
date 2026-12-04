import React, { useRef } from 'react';
import {
  User,
  BarChart3,
  BookOpen,
  Backpack,
  Shield,
  FolderArchive,
  Upload,
  Download,
  Sparkles,
} from 'lucide-react';
import { EditorTab, GAME_MOD_CONFIGS } from '../types/diablo';
import { useCharacter } from '../context/CharacterContext';

const TAB_ITEMS: Array<{
  tab: EditorTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { tab: EditorTab.HERO, label: 'Hero', icon: User },
  { tab: EditorTab.STATS, label: 'Stats', icon: BarChart3 },
  { tab: EditorTab.SPELLS, label: 'Spells', icon: BookOpen },
  { tab: EditorTab.INVENTORY, label: 'Inventory', icon: Backpack },
  { tab: EditorTab.ARMORY, label: 'Armory', icon: Shield },
  { tab: EditorTab.SAVES, label: 'Saves & MPQ', icon: FolderArchive },
  { tab: EditorTab.AI_VAULT, label: 'Cloud & AI Oracle', icon: Sparkles },
];

export function triggerBinaryDownload(bytes: Uint8Array, filename: string): void {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('Cannot export empty file (0 bytes).');
  }

  // Ensure an independent Uint8Array copy to avoid offset or detached-buffer bugs
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();

  // Crucial fix: Delay cleanup by 60 seconds.
  // Immediate synchronous URL.revokeObjectURL(url) causes Chromium / Safari / WebView
  // to terminate the asynchronous blob stream early, downloading an empty 0-byte file!
  setTimeout(() => {
    try {
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    } catch {
      // ignore cleanup errors
    }
  }, 60000);
}

export const TopBar: React.FC = () => {
  const {
    character,
    activeTab,
    selectTab,
    importSaveBytes,
    importNoctonicJson,
    exportSaveMpqBytes,
    showMessage,
  } = useCharacter();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultFilename = `${character.isMultiplayer ? 'multi' : 'single'}_${character.multiplayerSlot}.${GAME_MOD_CONFIGS[character.gameMod].defaultSaveExtension}`;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const lower = file.name.toLowerCase();
      const headText = new TextDecoder('utf-8', { fatal: false }).decode(
        bytes.subarray(0, 16)
      );
      if (
        lower.endsWith('.json') ||
        headText.replace(/^\uFEFF/, '').trimStart().startsWith('{')
      ) {
        const fullText = new TextDecoder('utf-8').decode(bytes);
        importNoctonicJson(fullText);
      } else {
        importSaveBytes(bytes, file.name);
      }
    } catch (err) {
      showMessage(
        `Failed to open file: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleQuickExport = () => {
    try {
      const mpqBytes = exportSaveMpqBytes();
      if (!mpqBytes || mpqBytes.length === 0) {
        throw new Error('Generated save is empty (0 bytes).');
      }
      triggerBinaryDownload(mpqBytes, defaultFilename);
      showMessage(
        `Exported ${defaultFilename} (${mpqBytes.length.toLocaleString()} bytes)`
      );
    } catch (err) {
      showMessage(
        `Export failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#3B2F2A] bg-[#161210]/95 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <img
            src="/devilutionx-crest.jpg"
            alt="DevilutionX Crest"
            className="w-9 h-9 rounded-md object-cover border border-[#9E7422]"
          />
          <div className="leading-tight">
            <span className="font-display text-sm sm:text-base font-bold tracking-wide text-[#FFD464] block whitespace-nowrap">
              DevilutionX Editor
            </span>
            <span className="text-[11px] text-[#A59B93] hidden sm:block whitespace-nowrap">
              Diablo 1 · Hellfire · VKD · Middle Earth
            </span>
          </div>
        </div>

        {/* Center: 6 Navigation Tabs (Desktop) */}
        <nav
          aria-label="Primary Editor Tabs"
          className="hidden lg:flex items-center gap-1"
        >
          {TAB_ITEMS.map(({ tab, label, icon: Icon }) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => selectTab(tab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#2C221F] text-[#FFD464] border border-[#9E7422]/70'
                    : 'text-[#A59B93] hover:text-[#E8E0D5] hover:bg-[#221B18] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${isActive ? 'text-[#FFD464]' : 'text-[#A59B93]'}`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Primary Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sv,.hsv,.json,*/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-[#2C221F] hover:bg-[#3B2F2A] text-[#E8E0D5] border border-[#3B2F2A] whitespace-nowrap transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#E5B044]" />
            <span className="hidden sm:inline">Open Save</span>
            <span className="sm:hidden">Open</span>
          </button>

          <button
            type="button"
            onClick={handleQuickExport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-bold bg-[#751212] hover:bg-[#C82323] text-white border border-[#EE3535]/50 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export {defaultFilename}</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet scrollable tab strip */}
      <nav
        aria-label="Mobile Editor Tabs"
        className="lg:hidden border-t border-[#3B2F2A]/70 bg-[#120E0C] px-3 py-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {TAB_ITEMS.map(({ tab, label, icon: Icon }) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => selectTab(tab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#2C221F] text-[#FFD464] border border-[#9E7422]/70'
                  : 'text-[#A59B93] hover:text-[#E8E0D5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
