import React from 'react';
import { Heart, Pause, Shield, Volume2, VolumeX, Zap, Magnet } from 'lucide-react';
import { CharacterConfig, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  activeChar: CharacterConfig;
  avatarUrl?: string;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  activeChar,
  avatarUrl,
  muted,
  onToggleMute,
  onPause,
}) => {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-2.5 safe-top sm:px-5 sm:pt-4">
      <div className="flex items-center justify-between gap-2">
        {/* Left: Character portrait + Level + HP */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-sky-200/15 bg-slate-950/70 px-2.5 py-1.5 backdrop-blur-md">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sky-200/25 bg-slate-900"
            style={{ borderColor: activeChar.accentColor }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={activeChar.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="font-display text-sm font-bold text-sky-200">
                #{activeChar.slot}
              </span>
            )}
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <span className="font-display">Lv.{hud.level}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="max-w-[92px] truncate text-slate-300">{activeChar.name}</span>
            </div>
            <div className="mt-1 flex items-center gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`h-3.5 w-3.5 ${
                    idx < hud.hp
                      ? 'fill-rose-500 text-rose-400'
                      : 'fill-slate-800 text-slate-700'
                  }`}
                />
              ))}
              <span className="ml-1 font-mono-num text-[11px] font-medium text-slate-300">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
          </div>
        </div>

        {/* Center/Right: Score & Coins */}
        <div className="flex items-center gap-2">
          <div className="rounded-2xl border border-sky-200/15 bg-slate-950/70 px-3 py-1.5 text-right backdrop-blur-md">
            <div className="font-mono-num text-base font-bold leading-tight text-white sm:text-lg">
              {hud.score.toLocaleString()}
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-amber-300">
              <span className="font-mono-num">{hud.runCoins} coins</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono-num text-sky-300">{hud.multiplier}x</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200/15 bg-slate-950/70 text-slate-200 backdrop-blur-md hover:bg-slate-900 active:scale-95"
            >
              {muted ? <VolumeX className="h-5 w-5 text-slate-400" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause Game"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200/15 bg-slate-950/70 text-slate-200 backdrop-blur-md hover:bg-slate-900 active:scale-95"
            >
              <Pause className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Level Progress Hairline Bar */}
      <div className="mx-auto w-full max-w-md">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-150"
            style={{ width: `${Math.round(hud.levelProgress * 100)}%` }}
          />
        </div>
      </div>

      {/* Active Power-Up Timers (clean inline counters, no clutter) */}
      {(hud.shieldTimeLeft > 0 || hud.turboTimeLeft > 0 || hud.magnetTimeLeft > 0) && (
        <div className="mx-auto flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-slate-100">
          {hud.shieldTimeLeft > 0 && (
            <span className="flex items-center gap-1 rounded-lg bg-cyan-950/80 px-2 py-1 text-cyan-200">
              <Shield className="h-3.5 w-3.5" />
              <span className="font-mono-num">{hud.shieldTimeLeft.toFixed(1)}s</span>
            </span>
          )}
          {hud.turboTimeLeft > 0 && (
            <span className="flex items-center gap-1 rounded-lg bg-amber-950/80 px-2 py-1 text-amber-200">
              <Zap className="h-3.5 w-3.5" />
              <span className="font-mono-num">{hud.turboTimeLeft.toFixed(1)}s</span>
            </span>
          )}
          {hud.magnetTimeLeft > 0 && (
            <span className="flex items-center gap-1 rounded-lg bg-violet-950/80 px-2 py-1 text-violet-200">
              <Magnet className="h-3.5 w-3.5" />
              <span className="font-mono-num">{hud.magnetTimeLeft.toFixed(1)}s</span>
            </span>
          )}
        </div>
      )}

      {/* Level Up Banner */}
      {hud.levelBannerText && (
        <div className="animate-frost-pop mx-auto mt-3 rounded-2xl border border-sky-300/40 bg-slate-950/85 px-5 py-2 text-center shadow-xl backdrop-blur-md">
          <div className="font-display text-lg font-extrabold tracking-tight text-sky-200 sm:text-xl">
            {hud.levelBannerText}
          </div>
        </div>
      )}
    </div>
  );
};
