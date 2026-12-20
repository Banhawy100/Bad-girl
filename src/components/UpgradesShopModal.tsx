import React from 'react';
import { Coins, X } from 'lucide-react';
import { SaveData, UPGRADE_DEFINITIONS, UpgradeKey } from '../game/types';

interface UpgradesShopModalProps {
  open: boolean;
  save: SaveData;
  onClose: () => void;
  onPurchaseUpgrade: (key: UpgradeKey, cost: number) => void;
}

export const UpgradesShopModal: React.FC<UpgradesShopModalProps> = ({
  open,
  save,
  onClose,
  onPurchaseUpgrade,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-frost-pop flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-sky-200/20 bg-[#0B1A2E] text-slate-100 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-sky-200/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Frost Upgrades</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Power up abilities using coins collected across runs.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 font-mono-num text-sm font-bold text-amber-300">
              <Coins className="h-4 w-4" />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Upgrades Modal"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200/15 bg-slate-900 text-slate-300 hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto p-4 sm:p-5">
          {UPGRADE_DEFINITIONS.map((def) => {
            const currentLvl = save.upgrades[def.key] || 1;
            const isMax = currentLvl >= def.maxLevel;
            const cost = def.baseCost + (currentLvl - 1) * def.costStep;
            const canAfford = !isMax && save.coins >= cost;

            return (
              <div
                key={def.key}
                className="flex items-center justify-between gap-4 rounded-2xl border border-sky-200/15 bg-slate-900/60 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-white">{def.name}</h3>
                    <span className="font-mono-num text-xs font-medium text-sky-300">
                      Lv.{currentLvl}/{def.maxLevel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{def.description}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex gap-1">
                      {Array.from({ length: def.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 w-5 rounded-full ${
                            i < currentLvl ? 'bg-sky-400' : 'bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-slate-200">
                      {def.unitLabel(currentLvl)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onPurchaseUpgrade(def.key, cost)}
                  className={`flex min-h-[44px] min-w-[92px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isMax
                      ? 'bg-emerald-950/60 text-emerald-300'
                      : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {isMax ? (
                    'Maxed'
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span className="font-mono-num">{cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
