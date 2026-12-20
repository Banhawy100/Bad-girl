import React, { useEffect, useRef } from 'react';
import { IceGameEngine } from '../game/engine';

interface GameCanvasProps {
  engineRef: React.MutableRefObject<IceGameEngine | null>;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ engineRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(380, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engineRef.current?.resize(w, h);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      if (engine) {
        engine.update(dt);
        engine.render(ctx);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [engineRef]);

  // Direct canvas swipe gestures (Up = Jump, Down = Slide, Left/Right = Drift, Tap = Ice Blast)
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touchStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const engine = engineRef.current;
    if (!start || !engine) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 22 && performance.now() - start.time < 260) {
      // Quick tap on canvas triggers Jump or Freeze Blast if airborne
      engine.triggerJump();
      return;
    }

    if (Math.abs(dy) > Math.abs(dx)) {
      if (dy < -24) {
        engine.triggerJump();
      } else if (dy > 24) {
        engine.triggerSlide(true);
        setTimeout(() => engine.triggerSlide(false), 450);
      }
    } else if (Math.abs(dx) > 24) {
      engine.nudgeHorizontal(dx < 0 ? -1 : 1);
    }
  };

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none-game">
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className="block h-full w-full touch-none-game"
      />
    </div>
  );
};
