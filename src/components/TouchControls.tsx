import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Snowflake } from 'lucide-react';
import { IceGameEngine } from '../game/engine';

interface TouchControlsProps {
  engineRef: React.MutableRefObject<IceGameEngine | null>;
  freezeCooldownRatio: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  engineRef,
  freezeCooldownRatio,
}) => {
  const isFreezeReady = freezeCooldownRatio <= 0.01;
  const readyPct = Math.round((1 - Math.min(1, Math.max(0, freezeCooldownRatio))) * 100);

  const setLeft = (held: boolean) => {
    if (engineRef.current) engineRef.current.input.left = held;
  };

  const setRight = (held: boolean) => {
    if (engineRef.current) engineRef.current.input.right = held;
  };

  const handleJumpDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (engineRef.current) {
      engineRef.current.input.jumpHeld = true;
      engineRef.current.triggerJump();
    }
  };

  const handleJumpUp = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (engineRef.current) {
      engineRef.current.input.jumpHeld = false;
      engineRef.current.releaseJump();
    }
  };

  const handleSlideDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (engineRef.current) {
      engineRef.current.input.slideHeld = true;
      engineRef.current.triggerSlide(true);
    }
  };

  const handleSlideUp = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (engineRef.current) {
      engineRef.current.input.slideHeld = false;
      engineRef.current.triggerSlide(false);
    }
  };

  const handleFreezeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    engineRef.current?.triggerFreezeBlast();
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 safe-bottom sm:px-6 sm:pb-5">
      {/* Left Thumb Zone: Ice Drift Left / Right */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Drift Left"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setLeft(true);
          }}
          onPointerUp={() => setLeft(false)}
          onPointerCancel={() => setLeft(false)}
          onPointerLeave={() => setLeft(false)}
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-200/20 bg-slate-900/75 text-sky-100 backdrop-blur-md active:scale-95 active:bg-sky-500/30 sm:h-15 sm:w-15"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          aria-label="Drift Right"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setRight(true);
          }}
          onPointerUp={() => setRight(false)}
          onPointerCancel={() => setRight(false)}
          onPointerLeave={() => setRight(false)}
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-200/20 bg-slate-900/75 text-sky-100 backdrop-blur-md active:scale-95 active:bg-sky-500/30 sm:h-15 sm:w-15"
        >
          <ArrowRight className="h-6 w-6" />
        </button>
      </div>

      {/* Right Thumb Zone: Slide, Freeze Blast, Jump */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <button
          type="button"
          aria-label="Slide or Duck"
          onPointerDown={handleSlideDown}
          onPointerUp={handleSlideUp}
          onPointerCancel={handleSlideUp}
          onPointerLeave={handleSlideUp}
          className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl border border-sky-200/20 bg-slate-900/75 text-sky-100 backdrop-blur-md active:scale-95 active:bg-sky-500/30 sm:h-15 sm:w-15"
        >
          <ArrowDown className="h-5 w-5" />
          <span className="text-[10px] font-semibold tracking-tight text-sky-200/80">Slide</span>
        </button>

        <button
          type="button"
          aria-label="Freeze Blast"
          onPointerDown={handleFreezeDown}
          className={`relative flex h-14 w-14 flex-col items-center justify-center overflow-hidden rounded-2xl border backdrop-blur-md transition-transform active:scale-95 sm:h-15 sm:w-15 ${
            isFreezeReady
              ? 'border-cyan-300/60 bg-cyan-500/30 text-white shadow-lg shadow-cyan-500/20'
              : 'border-slate-600/50 bg-slate-900/80 text-slate-400'
          }`}
        >
          {!isFreezeReady && (
            <div
              className="absolute inset-x-0 bottom-0 bg-cyan-400/20 transition-all duration-75"
              style={{ height: `${readyPct}%` }}
            />
          )}
          <Snowflake className="relative z-10 h-5 w-5" />
          <span className="relative z-10 text-[10px] font-semibold tracking-tight">
            {isFreezeReady ? 'Freeze' : `${readyPct}%`}
          </span>
        </button>

        <button
          type="button"
          aria-label="Jump or Double Jump"
          onPointerDown={handleJumpDown}
          onPointerUp={handleJumpUp}
          onPointerCancel={handleJumpUp}
          className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-sky-300/50 bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/30 active:scale-95 active:bg-sky-400 sm:h-17 sm:w-17"
        >
          <ArrowUp className="h-6 w-6 stroke-[2.5]" />
          <span className="text-[11px] font-bold tracking-tight">Jump</span>
        </button>
      </div>
    </div>
  );
};
