import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Download,
  Play,
  RotateCcw,
  Share,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterRosterModal } from './components/CharacterRosterModal';
import { GameCanvas } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import { UpgradesShopModal } from './components/UpgradesShopModal';
import { frostAudio } from './game/audio';
import { IceGameEngine } from './game/engine';
import { loadAndProcessCharacterImage, ProcessedSprite } from './game/spriteProcessor';
import { loadSaveData, persistSaveData } from './game/storage';
import {
  CharacterConfig,
  CharacterId,
  DEFAULT_CHARACTERS,
  GamePhase,
  HudSnapshot,
  SaveData,
  UpgradeKey,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

const INITIAL_HUD: HudSnapshot = {
  score: 0,
  runCoins: 0,
  level: 1,
  levelProgress: 0,
  hp: 3,
  maxHp: 3,
  multiplier: 1,
  freezeCooldownRatio: 0,
  shieldTimeLeft: 0,
  turboTimeLeft: 0,
  magnetTimeLeft: 0,
  reviveAvailable: false,
  comboCount: 0,
  levelBannerText: null,
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [phase, setPhase] = useState<GamePhase>('START');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [sprites, setSprites] = useState<Partial<Record<CharacterId, ProcessedSprite>>>({});

  const [rosterOpen, setRosterOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [unlockedCharModal, setUnlockedCharModal] = useState<{
    char: CharacterConfig;
    level: number;
  } | null>(null);
  const [lastRunStats, setLastRunStats] = useState<{
    score: number;
    coins: number;
    level: number;
    isNewBest: boolean;
  } | null>(null);

  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();

  const saveRef = useRef(save);
  saveRef.current = save;

  const engineRef = useRef<IceGameEngine | null>(null);

  // Persist save changes
  useEffect(() => {
    persistSaveData(save);
    frostAudio.setMuted(save.muted);
    engineRef.current?.setSaveData(save);
  }, [save]);

  // Process all 4 character images (pre-wired + user custom uploads) with automatic background removal
  useEffect(() => {
    let cancelled = false;

    DEFAULT_CHARACTERS.forEach((char) => {
      const src = save.customImages[char.id] || char.defaultImage;
      const cutout = save.autoCutout[char.id] ?? true;

      loadAndProcessCharacterImage(src, cutout)
        .then((processed) => {
          if (cancelled) return;
          setSprites((prev) => {
            const next = { ...prev, [char.id]: processed };
            engineRef.current?.setSprites(next);
            return next;
          });
        })
        .catch(() => {
          // Crisp vector fallback sprite handles any failed/unloaded asset automatically
        });
    });

    return () => {
      cancelled = true;
    };
  }, [save.customImages, save.autoCutout]);

  // Initialize game engine once
  if (!engineRef.current) {
    engineRef.current = new IceGameEngine(saveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onUnlockTriggered: (char, levelReached) => {
        setSave((prev) => {
          const unlockedIds = prev.unlockedIds.includes(char.id)
            ? prev.unlockedIds
            : [...prev.unlockedIds, char.id];
          return {
            ...prev,
            unlockedIds,
            activeCharacterId: char.id,
          };
        });
        setPhase('UNLOCK_CELEBRATION');
        setUnlockedCharModal({ char, level: levelReached });
      },
      onGameOver: (finalScore, runCoins, levelReached) => {
        const isNewBest = finalScore > saveRef.current.highScore;
        setSave((prev) => ({
          ...prev,
          coins: prev.coins + runCoins,
          highScore: Math.max(prev.highScore, finalScore),
          bestLevel: Math.max(prev.bestLevel, levelReached),
        }));
        setLastRunStats({
          score: finalScore,
          coins: runCoins,
          level: levelReached,
          isNewBest,
        });
        setPhase('GAME_OVER');
      },
    });
  }

  useEffect(() => {
    engineRef.current?.setSprites(sprites);
  }, [sprites]);

  const activeChar = useMemo(() => {
    return (
      DEFAULT_CHARACTERS.find((c) => c.id === save.activeCharacterId) || DEFAULT_CHARACTERS[0]
    );
  }, [save.activeCharacterId]);

  const startRun = useCallback(() => {
    frostAudio.unlock();
    setRosterOpen(false);
    setShopOpen(false);
    setUnlockedCharModal(null);
    setLastRunStats(null);
    setPhase('PLAYING');
    engineRef.current?.startNewRun();
  }, []);

  const pauseGame = useCallback(() => {
    if (phase !== 'PLAYING') return;
    setPhase('PAUSED');
    engineRef.current?.setPhase('PAUSED');
  }, [phase]);

  const resumeGame = useCallback(() => {
    if (phase !== 'PAUSED' && phase !== 'UNLOCK_CELEBRATION') return;
    setUnlockedCharModal(null);
    setPhase('PLAYING');
    engineRef.current?.setPhase('PLAYING');
  }, [phase]);

  const returnToMenu = useCallback(() => {
    setRosterOpen(false);
    setShopOpen(false);
    setUnlockedCharModal(null);
    setPhase('START');
    engineRef.current?.setPhase('START');
  }, []);

  // Keyboard Controls (WASD / Arrows / Space / Shift / E / P / Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engine.input.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engine.input.right = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (phase === 'PLAYING') {
          e.preventDefault();
          if (!e.repeat) {
            engine.input.jumpHeld = true;
            engine.triggerJump();
          }
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (phase === 'PLAYING') {
          e.preventDefault();
          engine.input.slideHeld = true;
          engine.triggerSlide(true);
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'KeyF') {
        if (phase === 'PLAYING' && !e.repeat) {
          e.preventDefault();
          engine.triggerFreezeBlast();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phase === 'PLAYING') {
          pauseGame();
        } else if (phase === 'PAUSED') {
          resumeGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engine.input.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engine.input.right = false;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        engine.input.jumpHeld = false;
        engine.releaseJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.input.slideHeld = false;
        engine.triggerSlide(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, pauseGame, resumeGame]);

  const toggleMute = () => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handlePurchaseUpgrade = (key: UpgradeKey, cost: number) => {
    setSave((prev) => {
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: (prev.upgrades[key] || 1) + 1,
        },
      };
    });
    frostAudio.playPowerUp();
  };

  const showInstallBanner = !isInstalled && !installBannerDismissed && (isInstallable || isMobile);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#071324] text-slate-50 select-none">
      {/* 60fps Canvas Arena */}
      <GameCanvas engineRef={engineRef} />

      {/* Active Play HUD & Touch Controls */}
      {phase === 'PLAYING' && (
        <>
          <GameHud
            hud={hud}
            activeChar={activeChar}
            avatarUrl={sprites[activeChar.id]?.previewUrl}
            muted={save.muted}
            onToggleMute={toggleMute}
            onPause={pauseGame}
          />
          <TouchControls
            engineRef={engineRef}
            freezeCooldownRatio={hud.freezeCooldownRatio}
          />
        </>
      )}

      {/* START SCREEN OVERLAY */}
      {phase === 'START' && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-b from-[#071324]/75 via-[#071324]/50 to-[#071324]/90 p-4 safe-top safe-bottom sm:p-6">
          {/* Top Bar */}
          <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4">
            <div className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Ice Man
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-slate-300">
              <span className="flex items-center gap-1.5 font-mono-num text-amber-300">
                <Coins className="h-4 w-4" />
                {save.coins.toLocaleString()}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5 font-mono-num text-sky-300">
                <Trophy className="h-4 w-4" />
                {save.highScore.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={save.muted ? 'Unmute Sound' : 'Mute Sound'}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200/15 bg-slate-900/80 text-slate-200 hover:bg-slate-800"
              >
                {save.muted ? <VolumeX className="h-5 w-5 text-slate-400" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </header>

          {/* Center Hero Focal Anchor */}
          <section className="mx-auto flex w-full max-w-lg flex-col items-center text-center">
            {/* Active Character Preview */}
            <div className="relative mb-3 flex h-36 w-32 items-center justify-center sm:h-44 sm:w-40">
              <div
                className="absolute inset-2 rounded-full blur-2xl opacity-35"
                style={{ backgroundColor: activeChar.accentColor }}
              />
              {sprites[activeChar.id] ? (
                <img
                  src={sprites[activeChar.id]?.previewUrl}
                  alt={activeChar.name}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)]"
                />
              ) : (
                <img
                  src={save.customImages[activeChar.id] || activeChar.defaultImage}
                  alt={activeChar.name}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)]"
                />
              )}
            </div>

            <h1 className="font-display text-balance text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Frost Dash
            </h1>
            <p className="mt-1.5 text-sm text-sky-100/80">
              {activeChar.name} · Best Level {save.bestLevel} · {save.unlockedIds.length}/4 Characters
            </p>

            {/* Primary CTA */}
            <div className="mt-5 flex w-full max-w-xs flex-col gap-2.5">
              <button
                type="button"
                onClick={startRun}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 px-6 text-base font-bold text-slate-950 shadow-lg shadow-sky-400/25 transition-transform hover:bg-sky-300 active:scale-[0.98]"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Start Run
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRosterOpen(true)}
                  className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-sky-200/20 bg-slate-900/80 px-4 text-sm font-semibold text-slate-100 backdrop-blur-md hover:bg-slate-800 active:scale-[0.98]"
                >
                  <Users className="h-4 w-4 text-sky-300" />
                  Characters
                </button>
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-sky-200/20 bg-slate-900/80 px-4 text-sm font-semibold text-slate-100 backdrop-blur-md hover:bg-slate-800 active:scale-[0.98]"
                >
                  <ShoppingBag className="h-4 w-4 text-amber-300" />
                  Upgrades
                </button>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Controls: Drift Left/Right · Jump (2x) · Slide · Freeze Blast (Shift / E)
            </p>
          </section>

          {/* Bottom Install / Add to Home Screen Hint Banner */}
          <div className="mx-auto w-full max-w-md">
            {showInstallBanner && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-sky-200/15 bg-slate-900/85 px-3.5 py-2.5 backdrop-blur-md">
                <div className="min-w-0 text-xs text-slate-200">
                  <div className="font-semibold text-white">Install Frost Dash</div>
                  <div className="truncate text-slate-400">
                    Add to Home Screen for full-screen offline play
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={install}
                      className="flex h-9 items-center gap-1.5 rounded-xl bg-sky-400 px-3 text-xs font-bold text-slate-950 hover:bg-sky-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Install
                    </button>
                  ) : isIOS ? (
                    <button
                      type="button"
                      onClick={() => setIosGuideOpen(true)}
                      className="flex h-9 items-center gap-1.5 rounded-xl bg-sky-400 px-3 text-xs font-bold text-slate-950 hover:bg-sky-300"
                    >
                      <Share className="h-3.5 w-3.5" />
                      Add
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setInstallBannerDismissed(true)}
                    aria-label="Dismiss install banner"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="animate-frost-pop w-full max-w-sm rounded-3xl border border-sky-200/20 bg-[#0B1A2E] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
            <p className="mt-1 font-mono-num text-xs text-slate-400">
              Level {hud.level} · Score {hud.score.toLocaleString()}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={resumeGame}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-400 font-bold text-slate-950 hover:bg-sky-300"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Resume
              </button>
              <button
                type="button"
                onClick={startRun}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-200/15 bg-slate-900 font-semibold text-slate-100 hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Run
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRosterOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sky-200/15 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Users className="h-4 w-4 text-sky-300" />
                  Characters
                </button>
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sky-200/15 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  <ShoppingBag className="h-4 w-4 text-amber-300" />
                  Upgrades
                </button>
              </div>
              <button
                type="button"
                onClick={returnToMenu}
                className="mt-1 flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-400 hover:bg-slate-900 hover:text-white"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CELEBRATORY CHARACTER UNLOCK MODAL */}
      {phase === 'UNLOCK_CELEBRATION' && unlockedCharModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="animate-frost-pop w-full max-w-sm rounded-3xl border border-sky-300/40 bg-[#0B1A2E] p-6 text-center shadow-2xl">
            <div className="mx-auto flex items-center justify-center gap-1.5 text-xs font-bold tracking-wide text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>LEVEL {unlockedCharModal.level} REACHED</span>
            </div>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold text-white">
              New Character Unlocked!
            </h2>

            <div className="mx-auto my-4 flex h-40 w-36 items-center justify-center rounded-2xl border border-sky-200/20 bg-[#071324] p-2">
              {sprites[unlockedCharModal.char.id] ? (
                <img
                  src={sprites[unlockedCharModal.char.id]?.previewUrl}
                  alt={unlockedCharModal.char.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <img
                  src={
                    save.customImages[unlockedCharModal.char.id] ||
                    unlockedCharModal.char.defaultImage
                  }
                  alt={unlockedCharModal.char.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="font-display text-xl font-bold text-sky-200">
              {unlockedCharModal.char.name}
            </div>
            <p className="mt-1 text-xs font-medium text-sky-400">
              {unlockedCharModal.char.perkLabel}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Switched to your new runner automatically!
            </p>

            <button
              type="button"
              onClick={resumeGame}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-400 font-bold text-slate-950 hover:bg-sky-300"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              Keep Running!
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {phase === 'GAME_OVER' && lastRunStats && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="animate-frost-pop w-full max-w-sm rounded-3xl border border-sky-200/20 bg-[#0B1A2E] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">Run Complete</h2>
            {lastRunStats.isNewBest && (
              <p className="mt-1 text-xs font-bold text-amber-300">New High Score!</p>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-sky-200/10 py-3.5">
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-white">
                  {lastRunStats.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Coins</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-amber-300">
                  +{lastRunStats.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Level</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-sky-300">
                  {lastRunStats.level}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={startRun}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-400 font-bold text-slate-950 hover:bg-sky-300"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sky-200/15 bg-slate-900 text-sm font-semibold text-slate-100 hover:bg-slate-800"
                >
                  <ShoppingBag className="h-4 w-4 text-amber-300" />
                  Upgrades
                </button>
                <button
                  type="button"
                  onClick={() => setRosterOpen(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sky-200/15 bg-slate-900 text-sm font-semibold text-slate-100 hover:bg-slate-800"
                >
                  <Users className="h-4 w-4 text-sky-300" />
                  Characters
                </button>
              </div>

              <button
                type="button"
                onClick={returnToMenu}
                className="mt-1 flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-400 hover:bg-slate-900 hover:text-white"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Add to Home Screen Guide Modal */}
      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-sky-200/20 bg-[#0B1A2E] p-6 text-slate-100 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">Add to Home Screen</h3>
            <p className="mt-2 text-sm text-slate-300">
              1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="mt-5 h-11 w-full rounded-xl bg-sky-400 text-sm font-bold text-slate-950 hover:bg-sky-300"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* CHARACTER ROSTER / ASSET MODAL */}
      <CharacterRosterModal
        open={rosterOpen}
        save={save}
        sprites={sprites}
        onClose={() => setRosterOpen(false)}
        onSelectCharacter={(id) =>
          setSave((prev) => ({ ...prev, activeCharacterId: id }))
        }
        onUploadImage={(id, dataUrl) =>
          setSave((prev) => ({
            ...prev,
            customImages: { ...prev.customImages, [id]: dataUrl },
          }))
        }
        onResetImage={(id) =>
          setSave((prev) => {
            const nextCustom = { ...prev.customImages };
            delete nextCustom[id];
            return { ...prev, customImages: nextCustom };
          })
        }
        onToggleAutoCutout={(id) =>
          setSave((prev) => ({
            ...prev,
            autoCutout: {
              ...prev.autoCutout,
              [id]: !(prev.autoCutout[id] ?? true),
            },
          }))
        }
        onUpdateThreshold={(id, newLevel) =>
          setSave((prev) => ({
            ...prev,
            unlockThresholds: {
              ...prev.unlockThresholds,
              [id]: newLevel,
            },
          }))
        }
        onToggleDevUnlockAll={() =>
          setSave((prev) => ({
            ...prev,
            devUnlockAll: !prev.devUnlockAll,
          }))
        }
      />

      {/* UPGRADES SHOP MODAL */}
      <UpgradesShopModal
        open={shopOpen}
        save={save}
        onClose={() => setShopOpen(false)}
        onPurchaseUpgrade={handlePurchaseUpgrade}
      />
    </main>
  );
}
