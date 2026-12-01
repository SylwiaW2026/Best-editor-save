import React, { useRef, useState } from 'react';
import {
  Archive,
  ClipboardPaste,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FolderOpen,
  PlusSquare,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { GAME_MOD_CONFIGS, GameMod } from '../types/diablo';
import { useCharacter } from '../context/CharacterContext';
import { triggerBinaryDownload } from '../components/TopBar';

export const SaveManagerScreen: React.FC = () => {
  const {
    character,
    mpqInfo,
    hexDump,
    vault,
    hasImportedNativeSave,
    importedFilename,
    setIsMultiplayer,
    setMultiplayerSlot,
    setGameMod,
    importSaveBytes,
    importNoctonicJson,
    getNoctonicJson,
    exportSaveMpqBytes,
    inspectImportedSave,
    saveToVault,
    loadFromVault,
    deleteFromVault,
    showMessage,
  } = useCharacter();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const modCfg = GAME_MOD_CONFIGS[character.gameMod];
  const defaultSaveFilename = `${character.isMultiplayer ? 'multi' : 'single'}_${character.multiplayerSlot}.${modCfg.defaultSaveExtension}`;

  const handleSelectedFile = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const lower = file.name.toLowerCase();
      const head = new TextDecoder('utf-8', { fatal: false }).decode(
        bytes.subarray(0, 16)
      );
      if (lower.endsWith('.json') || head.trimStart().startsWith('{')) {
        const text = new TextDecoder('utf-8').decode(bytes);
        importNoctonicJson(text);
      } else {
        importSaveBytes(bytes, file.name);
      }
    } catch (err) {
      showMessage(
        `Failed to read file: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleExportMpq = (filename: string) => {
    try {
      const bytes = exportSaveMpqBytes();
      triggerBinaryDownload(bytes, filename);
      showMessage(
        `DevilutionX save exported as ${filename} (${bytes.length.toLocaleString()} bytes).`
      );
    } catch (err) {
      showMessage(
        `MPQ export failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleExportJsonFile = () => {
    try {
      const json = getNoctonicJson();
      const bytes = new TextEncoder().encode(json);
      if (!bytes || bytes.length === 0) {
        throw new Error('Generated JSON is empty (0 bytes).');
      }
      const safeName = (character.name || 'hero')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_');
      triggerBinaryDownload(bytes, `${safeName}_hero.json`);
      showMessage(`Noctonic JSON exported (${bytes.length.toLocaleString()} bytes).`);
    } catch (err) {
      showMessage(`JSON export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(getNoctonicJson());
      showMessage(
        'Copied Noctonic JSON to clipboard (compatible with noctonic.github.io/diablo).'
      );
    } catch {
      showMessage('Clipboard copy failed; use Export JSON file instead.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Save Target, Import/Export & Paths Guide */}
        <div className="lg:col-span-6 space-y-6">
          {/* Save Target & Slot Config */}
          <section
            className={`rounded-xl bg-[#161210] border p-5 space-y-4 ${
              character.isMultiplayer
                ? 'border-[#EE3535]/70'
                : 'border-[#9E7422]/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#E5B044]">
                  Save Archive Format & Target
                </h2>
                <p className="text-xs text-[#A59B93]">
                  {character.isMultiplayer
                    ? 'Multiplayer Hero Mode (multi_*.sv / .hsv)'
                    : 'Single Player Hero Mode (single_*.sv / .hsv)'}
                </p>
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
                <span className="text-xs font-bold text-[#E8E0D5]">MP</span>
              </label>
            </div>

            <div>
              <span className="block text-xs text-[#A59B93] mb-1.5">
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

            <div className="rounded-lg bg-[#2C221F] border border-[#3B2F2A] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs text-[#A59B93]">Target Filename:</span>
              <span className="font-mono text-xs font-bold text-[#FFD464]">
                {defaultSaveFilename}
              </span>
            </div>
          </section>

          {/* File Operations (Drag & Drop + Export) */}
          <section className="rounded-xl bg-[#161210] border border-[#9E7422]/70 p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#E5B044]">
              Save File I/O (MPQ & Noctonic JSON)
            </h2>

            {/* Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleSelectedFile(f);
              }}
              className={`rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
                isDragging
                  ? 'border-[#FFD464] bg-[#221B18]'
                  : 'border-[#3B2F2A] bg-[#0C0908]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".sv,.hsv,.json,*/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleSelectedFile(f);
                }}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-[#E5B044] mx-auto mb-2" />
              <p className="text-xs text-[#E8E0D5] font-medium">
                Drop a DevilutionX{' '}
                <span className="font-mono text-[#FFD464]">.sv / .hsv</span> or{' '}
                <span className="font-mono text-[#5AA1FF]">.json</span> file
                here
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 px-4 py-1.5 rounded-md text-xs font-bold bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#9E7422]/70 text-[#FFD464] transition-colors"
              >
                Browse Local File
              </button>
              {hasImportedNativeSave && importedFilename && (
                <p className="text-[11px] text-[#67DE6E] mt-2">
                  Loaded MPQ container: {importedFilename} (non-hero entries
                  preserved on export)
                </p>
              )}
            </div>

            {/* Binary MPQ Exports */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleExportMpq(defaultSaveFilename)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold bg-[#751212] hover:bg-[#C82323] text-white border border-[#EE3535]/50 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Download Binary Save ({defaultSaveFilename})</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGameMod(GameMod.VANILLA_DIABLO);
                    setIsMultiplayer(true);
                    handleExportMpq('multi_0.sv');
                  }}
                  className="py-2 px-3 rounded-lg text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#751212] text-[#EE3535] transition-colors"
                >
                  MP Diablo (multi_0.sv)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGameMod(GameMod.HELLFIRE);
                    setIsMultiplayer(true);
                    handleExportMpq('multi_0.hsv');
                  }}
                  className="py-2 px-3 rounded-lg text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#751212] text-[#EE3535] transition-colors"
                >
                  MP Hellfire (multi_0.hsv)
                </button>
              </div>
            </div>

            {/* Noctonic JSON Actions */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#3B2F2A]">
              <button
                type="button"
                onClick={handleExportJsonFile}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#3B2F2A] text-[#E8E0D5]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422]/70 text-[#FFD464]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setJsonInputText('');
                  setShowJsonModal(true);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#17427C] text-[#5AA1FF]"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste JSON</span>
              </button>
            </div>
          </section>

          {/* DevilutionX Save Paths Guide */}
          <section className="rounded-xl bg-[#161210] border border-[#751212]/70 p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#EE3535]" />
              <h2 className="font-display text-sm font-bold text-[#EE3535]">
                DevilutionX Save File Paths
              </h2>
            </div>
            <div className="text-xs text-[#A59B93] space-y-1.5 leading-relaxed">
              <p className="font-mono text-[11px] text-[#E8E0D5]">
                Android: /Android/data/org.diasurgical.devilutionx/files/
              </p>
              <p className="font-mono text-[11px] text-[#E8E0D5]">
                PC/Linux: ~/.local/share/diasurgical/devilution/
              </p>
              <ul className="list-disc pl-4 space-y-0.5 pt-1">
                <li>
                  Diablo 1 SP / MP:{' '}
                  <span className="font-mono text-[#E8E0D5]">
                    single_0..3.sv
                  </span>{' '}
                  /{' '}
                  <span className="font-mono text-[#E8E0D5]">
                    multi_0..3.sv
                  </span>
                </li>
                <li>
                  Hellfire SP / MP:{' '}
                  <span className="font-mono text-[#E8E0D5]">
                    single_0..3.hsv
                  </span>{' '}
                  /{' '}
                  <span className="font-mono text-[#E8E0D5]">
                    multi_0..3.hsv
                  </span>
                </li>
                <li>
                  VKDMod & Middle Earth Mod use DevilutionX{' '}
                  <span className="font-mono text-[#E8E0D5]">.sv</span> save
                  containers.
                </li>
              </ul>
            </div>
          </section>
        </div>

        {/* Right: MPQ Inspector + Hex Dump + Snapshot Vault */}
        <div className="lg:col-span-6 space-y-6">
          {/* MPQ Tools & Hex Inspector */}
          <section className="rounded-xl bg-[#161210] border border-[#17427C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#5AA1FF]" />
                <h2 className="font-display text-base font-bold text-[#5AA1FF]">
                  MPQ Container & Hex Inspector
                </h2>
              </div>

              <button
                type="button"
                onClick={inspectImportedSave}
                className="px-3 py-1 rounded-md text-xs font-semibold bg-[#221B18] hover:bg-[#2C221F] border border-[#17427C] text-[#5AA1FF] transition-colors"
              >
                Inspect Archive
              </button>
            </div>

            {mpqInfo && (
              <div className="rounded-lg bg-[#221B18] border border-[#3B2F2A] p-3.5 space-y-1 text-xs">
                <div className="font-bold text-[#FFD464]">
                  Signature: {mpqInfo.signature} ·{' '}
                  {mpqInfo.isValidMpq
                    ? 'Valid MPQ Container'
                    : 'Binary Structure'}
                </div>
                <div className="text-[#A59B93] tabular-nums">
                  Archive Size: {mpqInfo.archiveSize.toLocaleString()} bytes ·
                  Header: {mpqInfo.headerSize} bytes · Sector:{' '}
                  {mpqInfo.sectorSize} bytes
                </div>
                <div className="text-[#5AA1FF] font-mono text-[11px]">
                  Detected Entries:{' '}
                  {mpqInfo.detectedInternalFiles.length > 0
                    ? mpqInfo.detectedInternalFiles.join(', ')
                    : 'None'}
                </div>
              </div>
            )}

            {hexDump ? (
              <pre className="rounded-lg bg-[#090605] border border-[#3B2F2A] p-3 text-[11px] leading-relaxed font-mono text-[#E8E0D5] overflow-x-auto max-h-72">
                {hexDump}
              </pre>
            ) : (
              <div className="rounded-lg bg-[#0C0908] border border-[#3B2F2A] p-4 text-xs text-[#A59B93]">
                Open a <span className="font-mono">.sv/.hsv</span> file or click{' '}
                <strong>Inspect Archive</strong> to view MPQ header fields and
                hex dump.
              </div>
            )}
          </section>

          {/* Snapshot Vault */}
          <section className="rounded-xl bg-[#161210] border border-[#3B2F2A] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-[#E5B044]" />
                <h2 className="font-display text-base font-bold text-[#E5B044]">
                  Backup Vault
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSnapshotLabel(
                    `${character.name} (Lv ${character.level}${character.isMultiplayer ? ' MP' : ''})`
                  );
                  setShowSnapshotModal(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-[#221B18] hover:bg-[#2C221F] border border-[#9E7422]/70 text-[#FFD464] transition-colors"
              >
                <PlusSquare className="w-3.5 h-3.5" />
                <span>Save Snapshot</span>
              </button>
            </div>

            <div className="space-y-2">
              {vault.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-[#221B18] border border-[#3B2F2A] px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#E8E0D5] truncate">
                      {entry.label}
                    </div>
                    <div className="text-[11px] text-[#A59B93] truncate">
                      {entry.character.name} · Lv {entry.character.level} ·{' '}
                      {GAME_MOD_CONFIGS[entry.character.gameMod].shortName} ·{' '}
                      {entry.timestamp}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadFromVault(entry)}
                      className="px-3 py-1 rounded text-xs font-bold bg-[#2C221F] hover:bg-[#3B2F2A] border border-[#9E7422]/60 text-[#FFD464] transition-colors"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFromVault(entry.id)}
                      aria-label={`Delete snapshot ${entry.label}`}
                      className="p-1.5 rounded text-[#A59B93] hover:text-[#EE3535] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Paste Noctonic JSON Modal */}
      {showJsonModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowJsonModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-xl bg-[#161210] border border-[#9E7422] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#3B2F2A] bg-[#221B18] flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-[#FFD464]" />
              <h3 className="font-display text-base font-bold text-[#FFD464]">
                Paste Noctonic DEADitor JSON
              </h3>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[#A59B93]">
                Paste character JSON exported from{' '}
                <span className="font-mono text-[#E8E0D5]">
                  noctonic.github.io/diablo
                </span>
                :
              </p>
              <textarea
                rows={9}
                value={jsonInputText}
                onChange={(e) => setJsonInputText(e.target.value)}
                placeholder='{"name": "Aidan", "class": "Warrior", ...}'
                className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] p-3 text-xs font-mono text-[#E8E0D5] focus:outline-none focus:border-[#E5B044]"
              />
            </div>
            <div className="px-5 py-3 bg-[#120E0D] border-t border-[#3B2F2A] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowJsonModal(false)}
                className="px-3.5 py-1.5 rounded-md text-xs text-[#A59B93] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (importNoctonicJson(jsonInputText)) {
                    setShowJsonModal(false);
                  }
                }}
                className="px-4 py-1.5 rounded-md text-xs font-bold bg-[#9E7422] hover:bg-[#E5B044] text-[#0C0908]"
              >
                Import JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Snapshot Modal */}
      {showSnapshotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowSnapshotModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl bg-[#161210] border border-[#9E7422] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#3B2F2A] bg-[#221B18]">
              <h3 className="font-display text-base font-bold text-[#FFD464]">
                Save Snapshot to Vault
              </h3>
            </div>
            <div className="p-5 space-y-3">
              <label
                htmlFor="snapshot-label-input"
                className="block text-xs text-[#A59B93]"
              >
                Snapshot label:
              </label>
              <input
                id="snapshot-label-input"
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                className="w-full rounded-lg bg-[#0C0908] border border-[#3B2F2A] px-3 py-2 text-sm text-[#E8E0D5] focus:outline-none focus:border-[#E5B044]"
              />
            </div>
            <div className="px-5 py-3 bg-[#120E0D] border-t border-[#3B2F2A] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSnapshotModal(false)}
                className="px-3.5 py-1.5 rounded-md text-xs text-[#A59B93] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  saveToVault(snapshotLabel);
                  setShowSnapshotModal(false);
                }}
                className="px-4 py-1.5 rounded-md text-xs font-bold bg-[#9E7422] hover:bg-[#E5B044] text-[#0C0908]"
              >
                Save Snapshot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
