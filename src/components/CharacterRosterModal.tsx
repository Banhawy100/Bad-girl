import React from 'react';
import { Check, Lock, RotateCcw, Scissors, Unlock, Upload, X } from 'lucide-react';
import { CharacterConfig, CharacterId, DEFAULT_CHARACTERS, SaveData } from '../game/types';
import { ProcessedSprite, readUploadedImageAsDataUrl } from '../game/spriteProcessor';

interface CharacterRosterModalProps {
  open: boolean;
  save: SaveData;
  sprites: Partial<Record<CharacterId, ProcessedSprite>>;
  onClose: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onUploadImage: (id: CharacterId, dataUrl: string) => void;
  onResetImage: (id: CharacterId) => void;
  onToggleAutoCutout: (id: CharacterId) => void;
  onUpdateThreshold: (id: CharacterId, newLevel: number) => void;
  onToggleDevUnlockAll: () => void;
}

export const CharacterRosterModal: React.FC<CharacterRosterModalProps> = ({
  open,
  save,
  sprites,
  onClose,
  onSelectCharacter,
  onUploadImage,
  onResetImage,
  onToggleAutoCutout,
  onUpdateThreshold,
  onToggleDevUnlockAll,
}) => {
  if (!open) return null;

  const handleFileChange = async (id: CharacterId, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readUploadedImageAsDataUrl(file);
      onUploadImage(id, dataUrl);
    } catch {
      // Ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-frost-pop flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-sky-200/20 bg-[#0B1A2E] text-slate-100 shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sky-200/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Characters &amp; Assets</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Select active runner, replace character photos, or customize unlock levels.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Characters Modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200/15 bg-slate-900 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Dev / Test Unlock All Bar */}
        <div className="flex items-center justify-between border-b border-sky-200/10 bg-slate-900/60 px-5 py-3">
          <div className="text-xs text-slate-300">
            <span className="font-semibold text-sky-300">Dev / Test Mode</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span>Unlock all 4 characters immediately for testing</span>
          </div>
          <button
            type="button"
            onClick={onToggleDevUnlockAll}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              save.devUnlockAll
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-sky-200/20 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {save.devUnlockAll ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {save.devUnlockAll ? 'All Unlocked' : 'Unlock All'}
          </button>
        </div>

        {/* Character Cards Grid */}
        <div className="grid grid-cols-1 gap-3.5 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
          {DEFAULT_CHARACTERS.map((char: CharacterConfig) => {
            const isUnlocked =
              save.devUnlockAll || save.unlockedIds.includes(char.id) || char.slot === 1;
            const isActive = save.activeCharacterId === char.id;
            const threshold = save.unlockThresholds[char.id] ?? char.defaultUnlockLevel;
            const cutoutEnabled = save.autoCutout[char.id] ?? true;
            const sprite = sprites[char.id];
            const hasCustom = Boolean(save.customImages[char.id]);

            return (
              <div
                key={char.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  isActive
                    ? 'border-sky-400 bg-sky-950/35'
                    : 'border-sky-200/15 bg-slate-900/60'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Sprite Preview Box */}
                  <div className="relative flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sky-200/15 bg-[#071324] p-1.5">
                    {sprite ? (
                      <img
                        src={sprite.previewUrl}
                        alt={char.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <img
                        src={save.customImages[char.id] || char.defaultImage}
                        alt={char.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    )}
                    {!isUnlocked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 backdrop-blur-[1px]">
                        <Lock className="h-5 w-5 text-slate-300" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display truncate text-base font-bold text-white">
                        {char.slot}. {char.name}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{char.tagline}</p>
                    <p className="mt-1 text-xs font-medium text-sky-300">{char.perkLabel}</p>

                    {/* Unlock Threshold Config */}
                    <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-300">
                      <span>Unlock:</span>
                      {char.slot === 1 ? (
                        <span className="font-mono-num font-semibold text-emerald-300">Level 1</span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onUpdateThreshold(char.id, Math.max(2, threshold - 1))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200/15 bg-slate-800 text-xs font-bold hover:bg-slate-700"
                          >
                            -
                          </button>
                          <span className="font-mono-num min-w-[3.2rem] text-center font-semibold text-white">
                            Lv. {threshold}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateThreshold(char.id, Math.min(25, threshold + 1))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200/15 bg-slate-800 text-xs font-bold hover:bg-slate-700"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Controls Row */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/10 pt-3">
                  <div className="flex items-center gap-1.5">
                    <label className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-sky-200/15 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Replace</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileChange(char.id, e)}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => onToggleAutoCutout(char.id)}
                      title="Toggle automatic background removal"
                      className={`flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                        cutoutEnabled
                          ? 'border-cyan-400/40 bg-cyan-950/60 text-cyan-200'
                          : 'border-sky-200/15 bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>Cutout</span>
                    </button>

                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => onResetImage(char.id)}
                        title="Restore default character image"
                        className="flex min-h-[38px] items-center justify-center rounded-xl border border-sky-200/15 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => onSelectCharacter(char.id)}
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-sky-400 text-slate-950'
                        : isUnlocked
                          ? 'bg-slate-100 text-slate-950 hover:bg-white'
                          : 'cursor-not-allowed bg-slate-800/80 text-slate-500'
                    }`}
                  >
                    {isActive && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    {isActive ? 'Active' : isUnlocked ? 'Select' : `Reach Lv.${threshold}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
