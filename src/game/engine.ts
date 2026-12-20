import { frostAudio } from './audio';
import { drawFallbackVectorCharacter, ProcessedSprite } from './spriteProcessor';
import {
  CharacterConfig,
  CharacterId,
  DEFAULT_CHARACTERS,
  GamePhase,
  HudSnapshot,
  SaveData,
} from './types';

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  slideHeld: boolean;
}

type ObstacleKind = 'spike' | 'icicle' | 'ice_block' | 'drone' | 'crate';
type CollectibleKind = 'coin' | 'crystal' | 'shield' | 'turbo' | 'magnet' | 'heart';

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  frozen: boolean;
  freezeTimer: number;
  warningTimer: number; // for falling icicles
  bobPhase: number;
}

interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  r: number;
  bobPhase: number;
}

interface FrostBolt {
  x: number;
  y: number;
  vx: number;
  r: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'shard';
  rot: number;
  vRot: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  alpha: number;
}

interface LevelPalette {
  skyTop: string;
  skyBottom: string;
  aurora1: string;
  aurora2: string;
  mountainFar: string;
  mountainNear: string;
  iceTop: string;
  iceBody: string;
}

const LEVEL_PALETTES: LevelPalette[] = [
  {
    skyTop: '#061122',
    skyBottom: '#0E294B',
    aurora1: 'rgba(56, 189, 248, 0.24)',
    aurora2: 'rgba(34, 211, 238, 0.18)',
    mountainFar: '#0B1F3A',
    mountainNear: '#122E52',
    iceTop: '#BAE6FD',
    iceBody: '#0C4A6E',
  },
  {
    skyTop: '#051A24',
    skyBottom: '#0E3A47',
    aurora1: 'rgba(45, 212, 191, 0.26)',
    aurora2: 'rgba(56, 189, 248, 0.2)',
    mountainFar: '#092834',
    mountainNear: '#103D4C',
    iceTop: '#99F6E4',
    iceBody: '#115E59',
  },
  {
    skyTop: '#130E2B',
    skyBottom: '#261C54',
    aurora1: 'rgba(167, 139, 250, 0.26)',
    aurora2: 'rgba(56, 189, 248, 0.2)',
    mountainFar: '#1A143B',
    mountainNear: '#271E54',
    iceTop: '#DDD6FE',
    iceBody: '#3730A3',
  },
  {
    skyTop: '#1D1229',
    skyBottom: '#3E204F',
    aurora1: 'rgba(244, 114, 182, 0.24)',
    aurora2: 'rgba(56, 189, 248, 0.2)',
    mountainFar: '#271738',
    mountainNear: '#3B2252',
    iceTop: '#FBCFE8',
    iceBody: '#6B21A8',
  },
  {
    skyTop: '#091826',
    skyBottom: '#1B3A4B',
    aurora1: 'rgba(251, 191, 36, 0.2)',
    aurora2: 'rgba(34, 211, 238, 0.22)',
    mountainFar: '#102436',
    mountainNear: '#1A3852',
    iceTop: '#E0F2FE',
    iceBody: '#0369A1',
  },
];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onUnlockTriggered: (char: CharacterConfig, levelReached: number) => void;
  onGameOver: (finalScore: number, runCoins: number, levelReached: number) => void;
}

export class IceGameEngine {
  private width = 390;
  private height = 740;
  private groundY = 600;

  private phase: GamePhase = 'START';
  private save: SaveData;
  private sprites: Partial<Record<CharacterId, ProcessedSprite>> = {};
  private callbacks: EngineCallbacks;

  public input: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    slideHeld: false,
  };

  // Player physics
  private px = 100;
  private py = 0; // bottom Y
  private pvx = 0;
  private pvy = 0;
  private pWidth = 46;
  private pHeight = 76;
  private onGround = true;
  private jumpsUsed = 0;
  private isSliding = false;
  private slideTimer = 0;
  private stridePhase = 0;
  private squashX = 1;
  private squashY = 1;
  private invulnTimer = 0;
  private hitFlashTimer = 0;

  // Run state
  private score = 0;
  private runCoins = 0;
  private level = 1;
  private levelElapsed = 0;
  private levelDuration = 17;
  private hp = 3;
  private maxHp = 3;
  private reviveAvailable = false;
  private comboCount = 0;
  private comboTimer = 0;

  // Abilities & power-ups
  private freezeCooldownTimer = 0;
  private freezeWaveRadius = 0;
  private freezeWaveAlpha = 0;
  private shieldTimer = 0;
  private turboTimer = 0;
  private magnetTimer = 0;
  private levelBannerTimer = 0;
  private levelBannerText: string | null = null;
  private screenShake = 0;

  // World scroll & entities
  private scrollOffset = 0;
  private nextEntityId = 1;
  private spawnObstacleTimer = 1.1;
  private spawnCollectibleTimer = 0.7;
  private spawnIcicleTimer = 4.2;
  private obstacles: Obstacle[] = [];
  private collectibles: Collectible[] = [];
  private bolts: FrostBolt[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private snowflakes: Snowflake[] = [];
  private unlockedThisRun = new Set<CharacterId>();
  private hudSyncTimer = 0;

  constructor(save: SaveData, callbacks: EngineCallbacks) {
    this.save = save;
    this.callbacks = callbacks;
    this.initSnowflakes();
  }

  setSaveData(save: SaveData) {
    this.save = save;
  }

  setSprites(sprites: Partial<Record<CharacterId, ProcessedSprite>>) {
    this.sprites = sprites;
  }

  setPhase(phase: GamePhase) {
    this.phase = phase;
  }

  resize(w: number, h: number) {
    this.width = Math.max(280, w);
    this.height = Math.max(380, h);
    // Leave generous space at bottom for ergonomic touch controls on mobile
    const bottomReserve = this.width < 640 ? Math.min(168, Math.max(132, this.height * 0.21)) : 120;
    this.groundY = this.height - bottomReserve;
    if (this.onGround || this.py > this.groundY) {
      this.py = this.groundY;
    }
    this.px = Math.min(Math.max(this.px, 44), this.width * 0.74);
    if (this.snowflakes.length === 0) {
      this.initSnowflakes();
    }
  }

  private initSnowflakes() {
    this.snowflakes = [];
    for (let i = 0; i < 65; i++) {
      this.snowflakes.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        r: 1 + Math.random() * 2.6,
        speed: 28 + Math.random() * 55,
        drift: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.6,
      });
    }
  }

  startNewRun() {
    this.phase = 'PLAYING';
    this.score = 0;
    this.runCoins = 0;
    this.level = 1;
    this.levelElapsed = 0;
    this.levelDuration = 16;

    const reviveLvl = this.save.upgrades.revive;
    this.maxHp = reviveLvl >= 3 ? 4 : 3;
    this.hp = this.maxHp;
    this.reviveAvailable = reviveLvl >= 2;

    this.comboCount = 0;
    this.comboTimer = 0;
    this.freezeCooldownTimer = 0;
    this.freezeWaveRadius = 0;
    this.freezeWaveAlpha = 0;
    this.shieldTimer = 0;
    this.turboTimer = 0;
    this.magnetTimer = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.screenShake = 0;

    this.px = Math.min(110, this.width * 0.24);
    this.py = this.groundY;
    this.pvx = 0;
    this.pvy = 0;
    this.onGround = true;
    this.jumpsUsed = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.squashX = 1;
    this.squashY = 1;

    this.obstacles = [];
    this.collectibles = [];
    this.bolts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.unlockedThisRun = new Set(this.save.unlockedIds);

    this.spawnObstacleTimer = 1.0;
    this.spawnCollectibleTimer = 0.5;
    this.spawnIcicleTimer = 4.5;

    this.levelBannerText = 'LEVEL 1 · FROST TRACK';
    this.levelBannerTimer = 2.0;
    this.pushHudSnapshot();
  }

  private getActiveChar(): CharacterConfig {
    return (
      DEFAULT_CHARACTERS.find((c) => c.id === this.save.activeCharacterId) ||
      DEFAULT_CHARACTERS[0]
    );
  }

  private getBaseScrollSpeed(): number {
    const levelBoost = Math.min(260, (this.level - 1) * 26);
    const turboBoost = this.turboTimer > 0 ? 175 : 0;
    return 250 + levelBoost + turboBoost;
  }

  private getFreezeCooldownMax(): number {
    const lvl = this.save.upgrades.freezeCooldown;
    return Math.max(1.2, 3.4 - (lvl - 1) * 0.45);
  }

  private getMultiplier(): number {
    const base = 1 + (this.save.upgrades.scoreMultiplier - 1) * 0.25;
    const turbo = this.turboTimer > 0 ? 2 : 1;
    return Number((base * turbo).toFixed(2));
  }

  triggerJump() {
    if (this.phase !== 'PLAYING') return;
    frostAudio.unlock();

    const activeChar = this.getActiveChar();
    const liftBonus = activeChar.id === 'char2' ? 1.08 : 1.0;

    if (this.onGround) {
      this.isSliding = false;
      this.slideTimer = 0;
      this.onGround = false;
      this.jumpsUsed = 1;
      this.pvy = -625 * liftBonus;
      this.squashX = 0.84;
      this.squashY = 1.18;
      this.spawnIceBurst(this.px, this.py, 8, '#E0F2FE');
      frostAudio.playJump();
    } else if (this.jumpsUsed < 2) {
      this.isSliding = false;
      this.jumpsUsed = 2;
      this.pvy = -560 * liftBonus;
      this.squashX = 0.82;
      this.squashY = 1.2;
      this.spawnIceBurst(this.px, this.py - 14, 12, '#38BDF8');
      frostAudio.playDoubleJump();
    }
  }

  releaseJump() {
    if (this.pvy < -230) {
      this.pvy *= 0.62;
    }
  }

  triggerSlide(active: boolean) {
    if (this.phase !== 'PLAYING') return;
    if (active) {
      frostAudio.unlock();
      if (!this.onGround) {
        // Fast slam down into slide!
        this.pvy = Math.max(this.pvy, 540);
      }
      if (!this.isSliding) {
        this.isSliding = true;
        this.slideTimer = 0.55;
        frostAudio.playSlide();
      }
    } else {
      this.isSliding = false;
    }
  }

  triggerFreezeBlast() {
    if (this.phase !== 'PLAYING') return;
    if (this.freezeCooldownTimer > 0) return;
    frostAudio.unlock();

    const activeChar = this.getActiveChar();
    const powerBonus = activeChar.id === 'char4' ? 1.25 : 1.0;

    this.freezeCooldownTimer = this.getFreezeCooldownMax();
    this.freezeWaveRadius = 24;
    this.freezeWaveAlpha = 0.95;

    // Fire piercing frost bolt ahead
    this.bolts.push({
      x: this.px + 24,
      y: this.py - (this.isSliding ? 20 : 42),
      vx: 680,
      r: 15 * powerBonus,
      life: 1.35,
    });

    // Immediate close-range frost nova wave
    const blastRadius = 150 * powerBonus;
    let shatteredCount = 0;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      const d = Math.hypot(cx - this.px, cy - (this.py - 36));
      if (d < blastRadius) {
        this.shatterObstacle(ob, i);
        shatteredCount++;
      }
    }
    if (shatteredCount > 0) {
      this.screenShake = Math.max(this.screenShake, 5);
    }

    this.spawnIceBurst(this.px + 20, this.py - 38, 16, '#22D3EE');
    frostAudio.playFreeze();
    this.pushHudSnapshot();
  }

  nudgeHorizontal(dir: -1 | 1) {
    if (this.phase !== 'PLAYING') return;
    this.pvx += dir * 210;
  }

  update(rawDt: number) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // Ambient snowfall always updates smoothly
    for (const s of this.snowflakes) {
      s.y += s.speed * dt;
      s.drift += dt * 1.4;
      s.x -= (this.phase === 'PLAYING' ? 35 : 14) * dt + Math.sin(s.drift) * 18 * dt;
      if (s.y > this.height + 10) {
        s.y = -10;
        s.x = Math.random() * (this.width + 120);
      }
      if (s.x < -20) {
        s.x = this.width + 20;
      }
    }

    if (this.phase !== 'PLAYING') return;

    const scrollSpeed = this.getBaseScrollSpeed();
    this.scrollOffset += scrollSpeed * dt;

    // Timers
    if (this.freezeCooldownTimer > 0) {
      this.freezeCooldownTimer = Math.max(0, this.freezeCooldownTimer - dt);
    }
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 24);
    if (this.levelBannerTimer > 0) {
      this.levelBannerTimer = Math.max(0, this.levelBannerTimer - dt);
      if (this.levelBannerTimer === 0) this.levelBannerText = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    if (this.freezeWaveAlpha > 0) {
      this.freezeWaveRadius += 480 * dt;
      this.freezeWaveAlpha = Math.max(0, this.freezeWaveAlpha - dt * 2.5);
    }

    // Score ticks up smoothly with speed & multiplier
    this.score += (scrollSpeed * 0.085 * this.getMultiplier()) * dt;

    // Level progression
    this.levelElapsed += dt * (this.turboTimer > 0 ? 1.35 : 1.0);
    if (this.levelElapsed >= this.levelDuration) {
      this.levelElapsed -= this.levelDuration;
      this.level += 1;
      this.levelDuration = Math.min(24, 16 + this.level * 0.7);
      this.onLevelUp();
      if (this.phase !== 'PLAYING') return;
    }

    // Horizontal ice-drift physics
    const accel = this.onGround ? 1550 : 1150;
    if (this.input.left && !this.input.right) {
      this.pvx -= accel * dt;
    } else if (this.input.right && !this.input.left) {
      this.pvx += accel * dt;
    } else {
      // Slick icy glide!
      const frictionPerSec = this.onGround ? 0.06 : 0.25;
      this.pvx *= Math.pow(frictionPerSec, dt);
    }
    this.pvx = Math.max(-360, Math.min(360, this.pvx));
    this.px += this.pvx * dt;

    const minX = 42;
    const maxX = Math.max(160, this.width * 0.72);
    if (this.px < minX) {
      this.px = minX;
      this.pvx = 0;
    } else if (this.px > maxX) {
      this.px = maxX;
      this.pvx = 0;
    }

    // Slide maintenance
    if (this.input.slideHeld && this.onGround) {
      this.isSliding = true;
      this.slideTimer = 0.2;
    } else if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 && !this.input.slideHeld) {
        this.isSliding = false;
      }
    }

    // Vertical physics
    if (!this.onGround) {
      this.pvy += 1680 * dt;
      this.py += this.pvy * dt;
      if (this.py >= this.groundY) {
        this.py = this.groundY;
        this.pvy = 0;
        this.onGround = true;
        this.jumpsUsed = 0;
        this.squashX = 1.18;
        this.squashY = 0.84;
        this.spawnIceBurst(this.px, this.groundY, 6, '#BAE6FD');
      }
    } else {
      this.stridePhase += dt * (scrollSpeed * 0.036);
      // Skate ice spray while sliding or turbo skating
      if ((this.isSliding || this.turboTimer > 0) && Math.random() < 0.65) {
        this.particles.push({
          x: this.px - 16,
          y: this.groundY - 2,
          vx: -scrollSpeed * 0.45 - Math.random() * 60,
          vy: -30 - Math.random() * 70,
          size: 2 + Math.random() * 3.5,
          alpha: 0.9,
          life: 0.35,
          maxLife: 0.35,
          color: this.turboTimer > 0 ? '#FBBF24' : '#E0F2FE',
          shape: 'shard',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 8,
        });
      }
    }

    // Relax squash/stretch back to 1
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    // Spawners
    this.spawnObstacleTimer -= dt;
    if (this.spawnObstacleTimer <= 0) {
      this.spawnObstacleWave();
      const minGap = Math.max(0.75, 1.65 - this.level * 0.085);
      const maxGap = Math.max(1.15, 2.35 - this.level * 0.09);
      this.spawnObstacleTimer = minGap + Math.random() * (maxGap - minGap);
    }

    if (this.level >= 2) {
      this.spawnIcicleTimer -= dt;
      if (this.spawnIcicleTimer <= 0) {
        this.spawnFallingIcicle();
        this.spawnIcicleTimer = Math.max(2.0, 5.0 - this.level * 0.3) + Math.random() * 2.0;
      }
    }

    this.spawnCollectibleTimer -= dt;
    if (this.spawnCollectibleTimer <= 0) {
      this.spawnCollectiblePattern();
      this.spawnCollectibleTimer = 1.1 + Math.random() * 1.1;
    }

    // Update bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.life -= dt;

      if (Math.random() < 0.7) {
        this.particles.push({
          x: b.x - 8,
          y: b.y + (Math.random() - 0.5) * 10,
          vx: -80,
          vy: (Math.random() - 0.5) * 30,
          size: 3,
          alpha: 0.85,
          life: 0.25,
          maxLife: 0.25,
          color: '#67E8F9',
          shape: 'circle',
          rot: 0,
          vRot: 0,
        });
      }

      let hit = false;
      for (let j = this.obstacles.length - 1; j >= 0; j--) {
        const ob = this.obstacles[j];
        if (
          b.x + b.r > ob.x &&
          b.x - b.r < ob.x + ob.w &&
          b.y + b.r > ob.y &&
          b.y - b.r < ob.y + ob.h
        ) {
          this.shatterObstacle(ob, j);
          hit = true;
          break;
        }
      }

      if (hit || b.life <= 0 || b.x > this.width + 60) {
        this.bolts.splice(i, 1);
      }
    }

    // Player collision box (tight & fair!)
    const hitW = this.pWidth * 0.64;
    const hitH = this.isSliding ? this.pHeight * 0.44 : this.pHeight * 0.82;
    const pLeft = this.px - hitW / 2;
    const pRight = this.px + hitW / 2;
    const pTop = this.py - hitH;
    const pBottom = this.py - 3;

    // Update obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (!ob) continue;
      ob.bobPhase += dt * 4;

      if (ob.kind === 'icicle') {
        if (ob.warningTimer > 0) {
          ob.warningTimer -= dt;
          ob.x -= scrollSpeed * 0.2 * dt;
        } else {
          ob.vy += 980 * dt;
          ob.y += ob.vy * dt;
          ob.x -= scrollSpeed * 0.35 * dt;
          if (ob.y + ob.h >= this.groundY) {
            this.spawnIceBurst(ob.x + ob.w / 2, this.groundY, 8, '#BAE6FD');
            this.obstacles.splice(i, 1);
            continue;
          }
        }
      } else {
        ob.x -= (scrollSpeed + ob.vx) * dt;
        if (ob.kind === 'drone') {
          ob.y += Math.sin(ob.bobPhase) * 28 * dt;
        }
      }

      if (ob.x + ob.w < -80) {
        this.obstacles.splice(i, 1);
        continue;
      }

      // Check collision
      if (pRight > ob.x + 4 && pLeft < ob.x + ob.w - 4 && pBottom > ob.y + 4 && pTop < ob.y + ob.h - 4) {
        if (ob.kind === 'crate' && this.isSliding) {
          // Sliding smashes snow crates!
          this.shatterObstacle(ob, i);
          this.score += 35 * this.getMultiplier();
          continue;
        }
        if (this.shieldTimer > 0 || this.turboTimer > 0) {
          this.shatterObstacle(ob, i);
          this.screenShake = Math.max(this.screenShake, 4);
          continue;
        }
        if (this.invulnTimer <= 0) {
          this.obstacles.splice(i, 1);
          const revived = this.handlePlayerHit();
          if (this.phase !== 'PLAYING') return;
          if (revived) break;
        }
      }
    }

    // Update collectibles
    const magnetRadius = 110 + (this.save.upgrades.magnet - 1) * 45;
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.bobPhase += dt * 5;
      c.x -= scrollSpeed * dt;

      if (this.magnetTimer > 0 && (c.kind === 'coin' || c.kind === 'crystal')) {
        const dx = this.px - c.x;
        const dy = this.py - 36 - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < magnetRadius && dist > 1) {
          const pull = 540 * dt;
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
        }
      }

      if (c.x + c.r < -40) {
        this.collectibles.splice(i, 1);
        continue;
      }

      const cy = c.y + Math.sin(c.bobPhase) * 4;
      const dx = Math.max(pLeft, Math.min(c.x, pRight)) - c.x;
      const dy = Math.max(pTop, Math.min(cy, pBottom)) - cy;
      if (dx * dx + dy * dy <= c.r * c.r) {
        this.collectItem(c);
        this.collectibles.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.rot += p.vRot * dt;
      p.alpha = p.life / p.maxLife;
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.06) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private onLevelUp() {
    frostAudio.playLevelUp();
    this.levelBannerText = `LEVEL ${this.level} · SPEED UP!`;
    this.levelBannerTimer = 2.4;
    this.spawnIceBurst(this.px, this.py - 40, 22, '#38BDF8');

    // Check automatic character unlocks
    for (const char of DEFAULT_CHARACTERS) {
      if (char.slot === 1) continue;
      const threshold = this.save.unlockThresholds[char.id] ?? char.defaultUnlockLevel;
      if (
        this.level >= threshold &&
        !this.save.unlockedIds.includes(char.id) &&
        !this.unlockedThisRun.has(char.id)
      ) {
        this.unlockedThisRun.add(char.id);
        this.phase = 'UNLOCK_CELEBRATION';
        frostAudio.playUnlockFanfare();
        this.pushHudSnapshot();
        this.callbacks.onUnlockTriggered(char, this.level);
        return;
      }
    }
    this.pushHudSnapshot();
  }

  private shatterObstacle(ob: Obstacle, index: number) {
    this.obstacles.splice(index, 1);
    const cx = ob.x + ob.w / 2;
    const cy = ob.y + ob.h / 2;
    this.spawnIceBurst(cx, cy, 14, '#67E8F9');
    const pts = Math.round(50 * this.getMultiplier());
    this.score += pts;
    this.addFloatingText(cx, cy - 10, `+${pts} SHATTER`, '#67E8F9');
    frostAudio.playShatter();
  }

  private handlePlayerHit(): boolean {
    this.hp -= 1;
    this.comboCount = 0;
    this.screenShake = 11;
    this.hitFlashTimer = 0.28;

    if (this.hp <= 0) {
      if (this.reviveAvailable) {
        this.reviveAvailable = false;
        this.hp = 2;
        this.invulnTimer = 2.4;
        this.shieldTimer = 2.4;
        this.obstacles = [];
        this.spawnIceBurst(this.px, this.py - 36, 30, '#FBBF24');
        this.addFloatingText(this.px, this.py - 84, 'FROST REVIVE!', '#FBBF24');
        frostAudio.playRevive();
        this.pushHudSnapshot();
        return true;
      }

      this.hp = 0;
      this.phase = 'GAME_OVER';
      frostAudio.playHit();
      this.pushHudSnapshot();
      this.callbacks.onGameOver(Math.floor(this.score), this.runCoins, this.level);
      return false;
    }

    this.invulnTimer = 1.65;
    this.spawnIceBurst(this.px, this.py - 36, 16, '#F43F5E');
    this.addFloatingText(this.px, this.py - 76, '-1 HP', '#FB7185');
    frostAudio.playHit();
    this.pushHudSnapshot();
    return false;
  }

  private collectItem(c: Collectible) {
    const mult = this.getMultiplier();
    if (c.kind === 'coin') {
      this.runCoins += 1;
      this.comboCount += 1;
      this.comboTimer = 2.2;
      const pts = Math.round((10 + Math.min(this.comboCount, 10) * 2) * mult);
      this.score += pts;
      this.spawnIceBurst(c.x, c.y, 5, '#FBBF24');
      frostAudio.playCoin(this.comboCount);
    } else if (c.kind === 'crystal') {
      this.runCoins += 3;
      this.comboCount += 2;
      this.comboTimer = 2.4;
      const pts = Math.round(45 * mult);
      this.score += pts;
      this.spawnIceBurst(c.x, c.y, 10, '#38BDF8');
      this.addFloatingText(c.x, c.y - 12, `+${pts}`, '#7DD3FC');
      frostAudio.playCrystal();
    } else if (c.kind === 'shield') {
      const charBonus = this.getActiveChar().id === 'char3' ? 1.15 : 1.0;
      const dur = (5 + (this.save.upgrades.shield - 1) * 1.5) * charBonus;
      this.shieldTimer = Math.max(this.shieldTimer, dur);
      this.addFloatingText(c.x, c.y - 14, 'ICE SHIELD!', '#22D3EE');
      this.spawnIceBurst(c.x, c.y, 14, '#22D3EE');
      frostAudio.playPowerUp();
    } else if (c.kind === 'turbo') {
      this.turboTimer = Math.max(this.turboTimer, 5.5);
      this.addFloatingText(c.x, c.y - 14, 'TURBO SKATE 2X!', '#FBBF24');
      this.spawnIceBurst(c.x, c.y, 14, '#FBBF24');
      frostAudio.playPowerUp();
    } else if (c.kind === 'magnet') {
      this.magnetTimer = Math.max(this.magnetTimer, 8.0);
      this.addFloatingText(c.x, c.y - 14, 'FROST MAGNET!', '#A78BFA');
      this.spawnIceBurst(c.x, c.y, 14, '#A78BFA');
      frostAudio.playPowerUp();
    } else if (c.kind === 'heart') {
      if (this.hp < this.maxHp) {
        this.hp += 1;
        this.addFloatingText(c.x, c.y - 14, '+1 HEART', '#FB7185');
      } else {
        this.score += Math.round(120 * mult);
        this.addFloatingText(c.x, c.y - 14, '+120 BONUS', '#FB7185');
      }
      this.spawnIceBurst(c.x, c.y, 12, '#FB7185');
      frostAudio.playPowerUp();
    }
    this.pushHudSnapshot();
  }

  private spawnObstacleWave() {
    const startX = this.width + 50;
    const roll = Math.random();

    if (this.level >= 3 && roll < 0.25) {
      // Hovering ice drone (slide under or jump over)
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'drone',
        x: startX,
        y: this.groundY - 94,
        w: 44,
        h: 34,
        vx: 45 + this.level * 6,
        vy: 0,
        frozen: false,
        freezeTimer: 0,
        warningTimer: 0,
        bobPhase: Math.random() * Math.PI * 2,
      });
      return;
    }

    if (this.level >= 4 && roll < 0.45) {
      // Fast sliding ice block
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'ice_block',
        x: startX,
        y: this.groundY - 46,
        w: 48,
        h: 46,
        vx: 95 + this.level * 10,
        vy: 0,
        frozen: false,
        freezeTimer: 0,
        warningTimer: 0,
        bobPhase: 0,
      });
      return;
    }

    if (roll < 0.65) {
      // Fragile snow crate (slide-smashable!)
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'crate',
        x: startX,
        y: this.groundY - 44,
        w: 42,
        h: 44,
        vx: 0,
        vy: 0,
        frozen: false,
        freezeTimer: 0,
        warningTimer: 0,
        bobPhase: 0,
      });
      return;
    }

    // Ice spike cluster (1 or 2 spikes at higher levels)
    const count = this.level >= 5 && Math.random() < 0.4 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'spike',
        x: startX + k * 34,
        y: this.groundY - 44,
        w: 32,
        h: 44,
        vx: 0,
        vy: 0,
        frozen: false,
        freezeTimer: 0,
        warningTimer: 0,
        bobPhase: 0,
      });
    }
  }

  private spawnFallingIcicle() {
    // Target ahead or near player's lane to encourage left/right drift!
    const targetX = Math.max(
      70,
      Math.min(this.width - 70, this.px + 60 + Math.random() * 140)
    );
    this.obstacles.push({
      id: this.nextEntityId++,
      kind: 'icicle',
      x: targetX,
      y: 72,
      w: 26,
      h: 48,
      vx: 0,
      vy: 60,
      frozen: false,
      freezeTimer: 0,
      warningTimer: 0.75,
      bobPhase: 0,
    });
  }

  private spawnCollectiblePattern() {
    const startX = this.width + 40;
    const roll = Math.random();

    if (roll < 0.14) {
      // Power-up pickup
      const kinds: CollectibleKind[] = ['shield', 'turbo', 'magnet', 'heart'];
      const chosen = kinds[Math.floor(Math.random() * kinds.length)];
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: chosen,
        x: startX,
        y: this.groundY - (65 + Math.random() * 75),
        r: 17,
        bobPhase: Math.random() * Math.PI * 2,
      });
      return;
    }

    if (roll < 0.36) {
      // Arc of coins + crystal apex
      for (let i = 0; i < 5; i++) {
        const arcY = this.groundY - 48 - Math.sin((i / 4) * Math.PI) * 84;
        this.collectibles.push({
          id: this.nextEntityId++,
          kind: i === 2 ? 'crystal' : 'coin',
          x: startX + i * 38,
          y: arcY,
          r: i === 2 ? 14 : 11,
          bobPhase: i * 0.5,
        });
      }
      return;
    }

    // Ground or mid-air coin line
    const yLevel = Math.random() < 0.5 ? this.groundY - 32 : this.groundY - 96;
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: 'coin',
        x: startX + i * 36,
        y: yLevel,
        r: 11,
        bobPhase: i * 0.4,
      });
    }
  }

  private spawnIceBurst(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 4.5,
        alpha: 1,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
        shape: i % 2 === 0 ? 'shard' : 'circle',
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x,
      y,
      vy: -54,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private pushHudSnapshot() {
    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      runCoins: this.runCoins,
      level: this.level,
      levelProgress: Math.min(1, this.levelElapsed / this.levelDuration),
      hp: this.hp,
      maxHp: this.maxHp,
      multiplier: this.getMultiplier(),
      freezeCooldownRatio: this.freezeCooldownTimer / this.getFreezeCooldownMax(),
      shieldTimeLeft: this.shieldTimer,
      turboTimeLeft: this.turboTimer,
      magnetTimeLeft: this.magnetTimer,
      reviveAvailable: this.reviveAvailable,
      comboCount: this.comboCount,
      levelBannerText: this.levelBannerText,
    });
  }

  render(ctx: CanvasRenderingContext2D) {
    const w = this.width;
    const h = this.height;
    const palette = LEVEL_PALETTES[(this.level - 1) % LEVEL_PALETTES.length];

    ctx.save();
    if (this.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * this.screenShake * 1.4;
      const sy = (Math.random() - 0.5) * this.screenShake * 1.4;
      ctx.translate(sx, sy);
    }

    // 1. Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.groundY);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Dynamic Aurora Borealis ribbons
    const t = performance.now() * 0.001;
    this.drawAurora(ctx, w, this.groundY, t, palette.aurora1, 0.24, 0);
    this.drawAurora(ctx, w, this.groundY, t * 0.7, palette.aurora2, 0.36, 2.2);

    // 3. Parallax mountain ranges
    this.drawMountains(ctx, w, this.groundY, this.scrollOffset * 0.14, 130, 190, palette.mountainFar);
    this.drawMountains(ctx, w, this.groundY, this.scrollOffset * 0.32, 78, 125, palette.mountainNear);

    // 4. Snowfall particles
    for (const s of this.snowflakes) {
      ctx.fillStyle = `rgba(240, 249, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Ice Track & Specular Streaks
    const iceGrad = ctx.createLinearGradient(0, this.groundY, 0, h);
    iceGrad.addColorStop(0, palette.iceTop);
    iceGrad.addColorStop(0.08, '#38BDF8');
    iceGrad.addColorStop(0.24, palette.iceBody);
    iceGrad.addColorStop(1, '#061529');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, this.groundY, w, h - this.groundY);

    // Crisp frost crust highlight
    ctx.fillStyle = 'rgba(240, 249, 255, 0.72)';
    ctx.fillRect(0, this.groundY, w, 4);

    // Scrolling diagonal ice sheen stripes
    const stripeGap = 110;
    const stripeOffset = this.scrollOffset % stripeGap;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.12)';
    for (let x = -stripeOffset - 60; x < w + 80; x += stripeGap) {
      ctx.beginPath();
      ctx.moveTo(x, this.groundY + 5);
      ctx.lineTo(x + 34, this.groundY + 5);
      ctx.lineTo(x + 8, this.groundY + 52);
      ctx.lineTo(x - 26, this.groundY + 52);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Collectibles
    for (const c of this.collectibles) {
      this.drawCollectible(ctx, c);
    }

    // 7. Obstacles
    for (const ob of this.obstacles) {
      this.drawObstacle(ctx, ob);
    }

    // 8. Frost Bolts & Nova Wave
    if (this.freezeWaveAlpha > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${this.freezeWaveAlpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(this.px, this.py - 36, this.freezeWaveRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of this.bolts) {
      ctx.save();
      const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 1.4);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.45, '#22D3EE');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Trailing tail
      ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - b.r * 0.6);
      ctx.lineTo(b.x - 32, b.y);
      ctx.lineTo(b.x, b.y + b.r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 9. Player
    this.drawPlayer(ctx);

    // 10. Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. Floating Texts
    for (const f of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / f.maxLife);
      ctx.font = '700 14px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#071324';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 12. Hit Flash Overlay
    if (this.hitFlashTimer > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${this.hitFlashTimer * 0.75})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  private drawAurora(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    t: number,
    color: string,
    yFrac: number,
    phase: number
  ) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    const baseY = groundY * yFrac;
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w; x += 36) {
      const y = baseY + Math.sin(x * 0.008 + t + phase) * 24 + Math.cos(x * 0.015 - t * 0.6) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, baseY + 95);
    for (let x = w; x >= 0; x -= 36) {
      const y =
        baseY + 70 + Math.sin(x * 0.008 + t + phase + 0.8) * 20;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawMountains(
    ctx: CanvasRenderingContext2D,
    w: number,
    groundY: number,
    offset: number,
    minPeak: number,
    maxPeak: number,
    color: string
  ) {
    ctx.fillStyle = color;
    const step = 130;
    const startIdx = Math.floor(offset / step) - 1;
    const shift = -(offset % step);

    ctx.beginPath();
    ctx.moveTo(0, groundY);
    const count = Math.ceil(w / step) + 3;
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const hash = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
      const peakH = minPeak + hash * (maxPeak - minPeak);
      const x = shift + i * step;
      ctx.lineTo(x + step * 0.5, groundY - peakH);
      ctx.lineTo(x + step, groundY - peakH * 0.35);
    }
    ctx.lineTo(w + step, groundY);
    ctx.closePath();
    ctx.fill();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      this.drawPlayerBody(ctx);
      ctx.restore();
    } else {
      this.drawPlayerBody(ctx);
    }
  }

  private drawPlayerBody(ctx: CanvasRenderingContext2D) {
    const activeChar = this.getActiveChar();
    const sprite = this.sprites[activeChar.id];

    // Ground shadow
    const airRatio = Math.max(0.25, 1 - (this.groundY - this.py) / 220);
    ctx.fillStyle = `rgba(3, 12, 24, ${0.38 * airRatio})`;
    ctx.beginPath();
    ctx.ellipse(this.px, this.groundY + 2, 24 * airRatio, 6 * airRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    // Magnet aura ring
    if (this.magnetTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(this.px, this.py - 36, 46 + Math.sin(performance.now() * 0.008) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Turbo aura
    if (this.turboTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.px, this.py - 36, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ice Shield bubble
    if (this.shieldTimer > 0) {
      ctx.save();
      const grad = ctx.createRadialGradient(this.px, this.py - 36, 12, this.px, this.py - 36, 48);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.04)');
      grad.addColorStop(0.8, 'rgba(34, 211, 238, 0.25)');
      grad.addColorStop(1, 'rgba(186, 230, 253, 0.75)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.px, this.py - 36, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (sprite) {
      ctx.save();
      ctx.translate(this.px, this.py);

      // Subtle tilt based on velocity or slide
      const tilt = this.isSliding
        ? -0.34
        : Math.max(-0.18, Math.min(0.18, this.pvx * 0.0005)) + (this.onGround ? Math.sin(this.stridePhase) * 0.04 : -0.06);
      ctx.rotate(tilt);

      const scaleX = this.squashX * (this.isSliding ? 1.12 : 1);
      const scaleY = this.squashY * (this.isSliding ? 0.56 : 1);
      ctx.scale(scaleX, scaleY);

      const targetH = this.pHeight + 10;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const drawW = Math.min(76, Math.max(38, targetH * aspect));
      const drawH = targetH;

      const bob = this.onGround && !this.isSliding ? Math.abs(Math.sin(this.stridePhase)) * 3.5 : 0;
      ctx.drawImage(sprite.canvas, -drawW / 2, -drawH - bob, drawW, drawH);
      ctx.restore();
    } else {
      drawFallbackVectorCharacter(
        ctx,
        activeChar,
        this.px,
        this.py,
        this.pHeight,
        this.isSliding,
        this.stridePhase
      );
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, ob: Obstacle) {
    ctx.save();
    if (ob.kind === 'spike') {
      const grad = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h);
      grad.addColorStop(0, '#F0F9FF');
      grad.addColorStop(0.45, '#38BDF8');
      grad.addColorStop(1, '#0284C7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y + ob.h);
      ctx.lineTo(ob.x + ob.w * 0.5, ob.y);
      ctx.lineTo(ob.x + ob.w, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (ob.kind === 'icicle') {
      if (ob.warningTimer > 0) {
        // Dashed danger lane indicator before falling
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(ob.x + ob.w / 2, ob.y + ob.h);
        ctx.lineTo(ob.x + ob.w / 2, this.groundY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const grad = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h);
      grad.addColorStop(0, '#BAE6FD');
      grad.addColorStop(1, '#F43F5E');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y);
      ctx.lineTo(ob.x + ob.w, ob.y);
      ctx.lineTo(ob.x + ob.w * 0.5, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
    } else if (ob.kind === 'ice_block') {
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 8);
      ctx.fill();
      ctx.stroke();

      // Inner crystal facet
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.beginPath();
      ctx.moveTo(ob.x + 6, ob.y + 6);
      ctx.lineTo(ob.x + ob.w - 10, ob.y + 6);
      ctx.lineTo(ob.x + 6, ob.y + ob.h - 10);
      ctx.closePath();
      ctx.fill();
    } else if (ob.kind === 'crate') {
      // Fragile snow crate (slide-smashable)
      ctx.fillStyle = '#7DD3FC';
      ctx.strokeStyle = '#0C4A6E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ob.x + 5, ob.y + 5);
      ctx.lineTo(ob.x + ob.w - 5, ob.y + ob.h - 5);
      ctx.moveTo(ob.x + ob.w - 5, ob.y + 5);
      ctx.lineTo(ob.x + 5, ob.y + ob.h - 5);
      ctx.stroke();
    } else if (ob.kind === 'drone') {
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, ob.w * 0.48, ob.h * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing visor eye
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(cx - 8, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCollectible(ctx: CanvasRenderingContext2D, c: Collectible) {
    const cy = c.y + Math.sin(c.bobPhase) * 4;
    ctx.save();
    if (c.kind === 'coin') {
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, cy, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B45309';
      ctx.fillRect(c.x - 1.5, cy - 5, 3, 10);
    } else if (c.kind === 'crystal') {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, cy - c.r);
      ctx.lineTo(c.x + c.r * 0.85, cy);
      ctx.lineTo(c.x, cy + c.r);
      ctx.lineTo(c.x - c.r * 0.85, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Power-up orb
      const colorMap: Record<string, string> = {
        shield: '#22D3EE',
        turbo: '#FBBF24',
        magnet: '#A78BFA',
        heart: '#FB7185',
      };
      const labelMap: Record<string, string> = {
        shield: 'S',
        turbo: 'T',
        magnet: 'M',
        heart: '+',
      };
      const col = colorMap[c.kind] || '#38BDF8';
      ctx.fillStyle = '#0B1B30';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, cy, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.font = '800 14px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelMap[c.kind] || '*', c.x, cy + 1);
    }
    ctx.restore();
  }
}
