import { CharacterConfig } from './types';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  previewUrl: string;
  width: number;
  height: number;
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Loads an image URL/dataURL, optionally performs automatic edge-connected
 * background removal (handles white cutouts, light studio backdrops, and gray
 * backgrounds), tight-crops transparent margins, and returns a normalized
 * offscreen HTMLCanvasElement + clean PNG dataURL preview.
 */
export function loadAndProcessCharacterImage(
  src: string,
  enableAutoCutout: boolean
): Promise<ProcessedSprite> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 128) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 128) * scale));

        const workCanvas = document.createElement('canvas');
        workCanvas.width = w;
        workCanvas.height = h;
        const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        if (enableAutoCutout) {
          // Sample border pixels to detect opaque uniform background (white or gray studio backdrop)
          const borderSamples: Array<[number, number, number]> = [];
          let transparentBorderCount = 0;
          let totalBorderChecked = 0;

          const samplePixel = (px: number, py: number) => {
            const idx = (py * w + px) * 4;
            totalBorderChecked++;
            if (data[idx + 3] < 40) {
              transparentBorderCount++;
            } else {
              borderSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
            }
          };

          const stepX = Math.max(1, Math.floor(w / 24));
          const stepY = Math.max(1, Math.floor(h / 24));
          for (let x = 0; x < w; x += stepX) {
            samplePixel(x, 0);
            samplePixel(x, h - 1);
          }
          for (let y = 0; y < h; y += stepY) {
            samplePixel(0, y);
            samplePixel(w - 1, y);
          }

          // Only run flood-fill removal if border isn't already predominantly transparent
          if (transparentBorderCount < totalBorderChecked * 0.7 && borderSamples.length > 0) {
            // Compute median-ish background reference from top corners
            const cornerCoords: Array<[number, number]> = [
              [0, 0],
              [w - 1, 0],
              [0, Math.floor(h * 0.25)],
              [w - 1, Math.floor(h * 0.25)],
              [0, h - 1],
              [w - 1, h - 1],
            ];
            const refs: Array<[number, number, number]> = [];
            for (const [cx, cy] of cornerCoords) {
              const idx = (cy * w + cx) * 4;
              if (data[idx + 3] >= 40) {
                refs.push([data[idx], data[idx + 1], data[idx + 2]]);
              }
            }

            // Also include pure white as a reference if corners are very bright
            const isNearNeutral = (r: number, g: number, b: number) => {
              const max = Math.max(r, g, b);
              const min = Math.min(r, g, b);
              return max - min < 28 && max > 125;
            };

            const matchesBg = (idx: number): boolean => {
              const a = data[idx + 3];
              if (a < 20) return true;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];

              // Pure/near white removal
              if (r > 236 && g > 236 && b > 236) return true;

              for (const [rr, rg, rb] of refs) {
                const dist = colorDist(r, g, b, rr, rg, rb);
                if (dist < 38 && (isNearNeutral(r, g, b) || dist < 24)) {
                  return true;
                }
              }
              return false;
            };

            const visited = new Uint8Array(w * h);
            const queue = new Int32Array(w * h);
            let head = 0;
            let tail = 0;

            const tryEnqueue = (px: number, py: number) => {
              const pos = py * w + px;
              if (visited[pos]) return;
              const idx = pos * 4;
              if (matchesBg(idx)) {
                visited[pos] = 1;
                queue[tail++] = pos;
              }
            };

            for (let x = 0; x < w; x++) {
              tryEnqueue(x, 0);
              tryEnqueue(x, h - 1);
            }
            for (let y = 0; y < h; y++) {
              tryEnqueue(0, y);
              tryEnqueue(w - 1, y);
            }

            while (head < tail) {
              const pos = queue[head++];
              const idx = pos * 4;
              data[idx + 3] = 0;

              const px = pos % w;
              const py = (pos - px) / w;
              if (px > 0) tryEnqueue(px - 1, py);
              if (px < w - 1) tryEnqueue(px + 1, py);
              if (py > 0) tryEnqueue(px, py - 1);
              if (py < h - 1) tryEnqueue(px, py + 1);
            }

            // Soft 1px edge feathering where opaque pixels border newly cleared pixels
            const copyAlpha = new Uint8ClampedArray(w * h);
            for (let i = 0; i < w * h; i++) {
              copyAlpha[i] = data[i * 4 + 3];
            }
            for (let y = 1; y < h - 1; y++) {
              for (let x = 1; x < w - 1; x++) {
                const pos = y * w + x;
                if (copyAlpha[pos] > 0) {
                  let emptyNeighbors = 0;
                  if (copyAlpha[pos - 1] === 0) emptyNeighbors++;
                  if (copyAlpha[pos + 1] === 0) emptyNeighbors++;
                  if (copyAlpha[pos - w] === 0) emptyNeighbors++;
                  if (copyAlpha[pos + w] === 0) emptyNeighbors++;
                  if (emptyNeighbors > 0) {
                    const idx = pos * 4;
                    // Desaturate bright white fringe slightly and soften alpha
                    if (data[idx] > 210 && data[idx + 1] > 210 && data[idx + 2] > 210) {
                      data[idx + 3] = Math.round(data[idx + 3] * (emptyNeighbors >= 2 ? 0.35 : 0.65));
                    }
                  }
                }
              }
            }

            ctx.putImageData(imgData, 0, 0);
          }
        }

        // Tight bounding box crop of non-transparent pixels
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let hasOpaque = false;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const alpha = data[(y * w + x) * 4 + 3];
            if (alpha > 20) {
              hasOpaque = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (!hasOpaque) {
          minX = 0;
          minY = 0;
          maxX = w - 1;
          maxY = h - 1;
        }

        const cropW = Math.max(1, maxX - minX + 1);
        const cropH = Math.max(1, maxY - minY + 1);
        const pad = 4;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW + pad * 2;
        outCanvas.height = cropH + pad * 2;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          reject(new Error('Output canvas unavailable'));
          return;
        }
        outCtx.drawImage(workCanvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);

        resolve({
          canvas: outCanvas,
          previewUrl: outCanvas.toDataURL('image/png'),
          width: outCanvas.width,
          height: outCanvas.height,
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

/**
 * Downscales a user-uploaded File into a compact data URL suitable for localStorage.
 */
export function readUploadedImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxSide = 440;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const cw = Math.max(1, Math.round(img.width * scale));
        const ch = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = rawUrl;
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Draws a crisp stylized vector fallback character when an image hasn't loaded yet.
 */
export function drawFallbackVectorCharacter(
  ctx: CanvasRenderingContext2D,
  char: CharacterConfig,
  cx: number,
  bottomY: number,
  height: number,
  isSliding: boolean,
  stridePhase: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  if (isSliding) {
    ctx.scale(1.15, 0.56);
    ctx.rotate(-0.22);
  }

  const w = height * 0.48;
  const bodyH = height * 0.62;
  const headR = height * 0.17;

  // Skates / boots
  const swing = Math.sin(stridePhase) * 6;
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-w * 0.36 + swing, -10, 14, 10, 4);
  ctx.roundRect(w * 0.08 - swing, -10, 14, 10, 4);
  ctx.fill();

  // Ice blade glint
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.38 + swing, 0);
  ctx.lineTo(-w * 0.05 + swing, 0);
  ctx.moveTo(w * 0.06 - swing, 0);
  ctx.lineTo(w * 0.38 - swing, 0);
  ctx.stroke();

  // Onesie / outfit torso
  ctx.fillStyle = char.suitColor;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-w * 0.42, -bodyH - 6, w * 0.84, bodyH, 12);
  ctx.fill();
  ctx.stroke();

  // Accent chest heart/emblem
  ctx.fillStyle = char.accentColor;
  ctx.beginPath();
  ctx.arc(0, -bodyH * 0.55 - 6, w * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const headY = -bodyH - headR - 4;
  ctx.fillStyle = '#FDBA74';
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Beanie
  ctx.fillStyle = char.beanieColor;
  ctx.beginPath();
  ctx.arc(0, headY - 2, headR + 1.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pom-pom
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(0, headY - headR - 4, 5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-4, headY + 1, 2.2, 0, Math.PI * 2);
  ctx.arc(5, headY + 1, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
