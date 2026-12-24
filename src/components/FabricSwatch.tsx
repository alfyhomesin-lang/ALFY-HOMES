import { useEffect, useRef, useState } from 'react';
import type { OpacityLevel, WeavePattern } from '../types';

export type SwatchView = 'flat' | 'drape' | 'closeup';

interface FabricSwatchProps {
  hex: string;
  accentHex: string;
  weave: WeavePattern;
  opacity?: OpacityLevel;
  view?: SwatchView;
  photoUrl?: string;
  className?: string;
  label?: string;
}

// Deterministic pseudo-random generator for reproducible yarn texture
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

// Cache generated data URLs so scrolling/filtering 43 cards is instantaneous
const swatchCache = new Map<string, string>();

function renderSwatchDataUrl(
  hex: string,
  accentHex: string,
  weave: WeavePattern,
  opacity: OpacityLevel,
  view: SwatchView,
  w: number,
  h: number
): string {
  const key = `${hex}|${accentHex}|${weave}|${opacity}|${view}|${w}x${h}`;
  const cached = swatchCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const base = hexToRgb(hex);
  const accent = hexToRgb(accentHex);
  const seed =
    base[0] * 131 + base[1] * 17 + base[2] * 7 + weave.charCodeAt(0) * 97 + view.charCodeAt(0);
  const rand = mulberry32(seed);

  // Fill pixel texture buffer
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const scale = view === 'closeup' ? 2.8 : view === 'drape' ? 0.85 : 1.0;

  // Precompute subtle yarn slub tracks for rows/cols
  const rowJitter = new Float32Array(h);
  const colJitter = new Float32Array(w);
  for (let y = 0; y < h; y++) rowJitter[y] = (rand() - 0.5) * 2;
  for (let x = 0; x < w; x++) colJitter[x] = (rand() - 0.5) * 2;

  // Precompute occasional organic linen slubs
  const slubRow = new Float32Array(h);
  const slubCol = new Float32Array(w);
  for (let y = 0; y < h; y++) slubRow[y] = rand() > 0.9 ? (rand() - 0.35) * 26 : 0;
  for (let x = 0; x < w; x++) slubCol[x] = rand() > 0.91 ? (rand() - 0.35) * 24 : 0;

  for (let y = 0; y < h; y++) {
    const sy = y / scale;
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;

      // Drape displacement warps pattern gently with vertical curtain folds
      let foldShade = 1.0;
      let foldSpec = 0;
      let sampleX = x / scale;
      let sampleY = sy;

      if (view === 'drape') {
        // Multi-pleat cosine wave (7 major pleats + subtle organic variation)
        const taper = 0.85 + ny * 0.25;
        const phase = nx * Math.PI * 13.5 + Math.sin(ny * 2.4 + nx * 3.1) * 0.32;
        const secondary = Math.sin(nx * Math.PI * 6.75 + 0.8) * 0.22;
        const wave = Math.sin(phase) * 0.78 + secondary;
        const slope = Math.cos(phase);

        // Directional soft window side-light from left-top
        foldShade = 0.74 + (wave * 0.5 + 0.5) * 0.32 + slope * 0.11;
        // Ambient occlusion deeper at top header pleat pinch
        const headerShadow = ny < 0.14 ? 0.88 + (ny / 0.14) * 0.12 : 1.0;
        const bottomSoft = ny > 0.88 ? 1.0 - ((ny - 0.88) / 0.12) * 0.08 : 1.0;
        foldShade *= headerShadow * bottomSoft * (0.96 + (1 - taper) * 0.06);

        // Velvet / satin specular sheen along ridges
        if (weave === 'velvet' || weave === 'satin') {
          const ridge = Math.max(0, wave * 0.5 + 0.5);
          foldSpec = Math.pow(ridge, weave === 'velvet' ? 3.2 : 2.2) * (weave === 'velvet' ? 38 : 30);
        } else {
          foldSpec = Math.max(0, slope) * 8;
        }

        sampleX += Math.cos(phase) * (view === 'drape' ? 3.4 : 0);
        sampleY += Math.sin(phase) * 0.6;
      }

      let r = base[0];
      let g = base[1];
      let b = base[2];

      const gx = Math.floor(sampleX);
      const gy = Math.floor(sampleY);
      const grain = (rand() - 0.5) * (view === 'closeup' ? 16 : 9);

      switch (weave) {
        case 'linen-slub': {
          const warp = Math.sin(sampleX * 1.65) * 7;
          const weft = Math.sin(sampleY * 1.55) * 7;
          const over = ((gx + gy) & 1) === 0 ? 5 : -5;
          const slub =
            slubRow[clampIdx(Math.floor(sy), h)] * 0.65 +
            slubCol[clampIdx(Math.floor(sampleX), w)] * 0.45;
          const t = Math.max(0, Math.min(1, 0.14 + (slub > 6 ? 0.35 : 0)));
          [r, g, b] = mixRgb(base, accent, t);
          const d = warp + weft + over + slub * 0.35 + grain;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'sheer-voile': {
          const meshX = Math.abs(Math.sin(sampleX * 1.45));
          const meshY = Math.abs(Math.sin(sampleY * 1.45));
          const thread = Math.max(meshX, meshY);
          // Warm sunlit window backdrop visible through gaps
          const windowGlow: [number, number, number] =
            view === 'drape'
              ? [248 - ny * 10, 245 - ny * 10, 236 - ny * 8]
              : [244, 240, 232];
          const alpha = 0.48 + thread * 0.4;
          [r, g, b] = mixRgb(windowGlow, mixRgb(base, accent, 0.18), alpha);
          const d =
            slubRow[clampIdx(Math.floor(sy), h)] * 0.25 +
            rowJitter[clampIdx(Math.floor(sy), h)] * 3 +
            grain * 0.6;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'velvet': {
          // Soft mottled nap clouds + fine upright micro-pile
          const nap =
            Math.sin(sampleX * 0.045 + Math.cos(sampleY * 0.035) * 1.8) * 0.5 +
            Math.cos(sampleY * 0.055 - sampleX * 0.025) * 0.5;
          const t = Math.max(0, Math.min(1, 0.28 - nap * 0.24));
          [r, g, b] = mixRgb(base, accent, t);
          const pile = (rand() - 0.5) * (view === 'closeup' ? 24 : 11);
          const directionalSheen = (1 - Math.abs(nx - 0.38)) * (view === 'flat' ? 18 : 6);
          r += pile + directionalSheen;
          g += pile + directionalSheen;
          b += pile + directionalSheen;
          break;
        }
        case 'herringbone': {
          const colBand = Math.floor(sampleX / 10);
          const dir = colBand % 2 === 0 ? 1 : -1;
          const diag = (sampleX * dir + sampleY) % 6;
          const isAccent = diag >= 0 ? diag < 2.8 : diag + 6 < 2.8;
          [r, g, b] = mixRgb(base, accent, isAccent ? 0.58 : 0.08);
          const rib = Math.sin((sampleX * dir + sampleY) * 1.1) * 8 + grain;
          r += rib;
          g += rib;
          b += rib;
          break;
        }
        case 'boucle': {
          // Looped organic nubs using layered interference
          const loopA = Math.sin(sampleX * 0.52 + Math.sin(sampleY * 0.48) * 1.7);
          const loopB = Math.cos(sampleY * 0.58 + Math.cos(sampleX * 0.42) * 1.7);
          const curl = loopA * loopB;
          const nub = curl > 0.22 ? 16 : curl < -0.24 ? -18 : curl * 22;
          const t = Math.max(0, Math.min(1, 0.22 + (curl < -0.1 ? 0.52 : 0)));
          [r, g, b] = mixRgb(base, accent, t);
          r += nub + grain * 1.25;
          g += nub + grain * 1.25;
          b += nub + grain * 1.25;
          break;
        }
        case 'twill': {
          const diag = Math.sin((sampleX + sampleY) * 1.18);
          const t = diag > 0 ? 0.14 : 0.42;
          [r, g, b] = mixRgb(base, accent, t);
          const d = diag * 7 + grain * 0.8;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'basketweave': {
          const bx = Math.floor(sampleX / 4);
          const by = Math.floor(sampleY / 4);
          const horiz = ((bx + by) & 1) === 0;
          const groove = horiz ? Math.sin(sampleY * 1.65) * 10 : Math.sin(sampleX * 1.65) * 10;
          const edge =
            sampleX % 4 < 0.7 || sampleY % 4 < 0.7 ? -10 : 4;
          [r, g, b] = mixRgb(base, accent, horiz ? 0.15 : 0.46);
          const d = groove + edge + grain * 0.9;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'stripe': {
          const period = view === 'closeup' ? 24 : 20;
          const pos = ((sampleX % period) + period) % period;
          const mainLine = pos < 3.6;
          const hairLine = pos > 6.2 && pos < 7.6;
          const t = mainLine ? 0.82 : hairLine ? 0.42 : 0.04;
          [r, g, b] = mixRgb(base, accent, t);
          const weaveTex =
            Math.sin(sampleX * 1.7) * 5 + Math.sin(sampleY * 1.6) * 5 + grain;
          r += weaveTex;
          g += weaveTex;
          b += weaveTex;
          break;
        }
        case 'check': {
          const period = 28;
          const px = ((sampleX % period) + period) % period;
          const py = ((sampleY % period) + period) % period;
          const onX = px < 2.2;
          const onY = py < 2.2;
          const t = onX && onY ? 0.92 : onX || onY ? 0.56 : 0.05;
          [r, g, b] = mixRgb(base, accent, t);
          const d =
            Math.sin(sampleX * 1.6) * 5 +
            Math.sin(sampleY * 1.6) * 5 +
            slubRow[clampIdx(Math.floor(sy), h)] * 0.2 +
            grain;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'ikat': {
          const tileW = 28;
          const tileH = 44;
          const tx = Math.abs((((sampleX % tileW) + tileW) % tileW) - tileW / 2) / (tileW / 2);
          const ty = Math.abs((((sampleY % tileH) + tileH) % tileH) - tileH / 2) / (tileH / 2);
          // Feathered resist-dye bleed along warp direction
          const feather = Math.sin(sampleX * 2.1) * 0.09 + rowJitter[clampIdx(Math.floor(sy), h)] * 0.03;
          const dist = tx + ty + feather;
          const inMotif = (dist < 0.72 && dist > 0.42) || dist < 0.22;
          [r, g, b] = mixRgb(base, accent, inMotif ? 0.78 : 0.06);
          const d = Math.sin(sampleY * 1.5) * 6 + grain;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'botanical': {
          // Subtle repeating stylised palm / fern silhouette
          const fx = sampleX * 0.095;
          const fy = sampleY * 0.095;
          const stem = Math.sin(fx + Math.sin(fy * 0.6) * 0.7);
          const frond = Math.sin(fy * 2.6 - Math.abs(stem) * 4.2) * Math.cos(fx * 1.8);
          const isLeaf = frond > 0.34;
          [r, g, b] = mixRgb(base, accent, isLeaf ? 0.62 : 0.06);
          const d =
            (isLeaf ? Math.sin(sampleX * 1.4) * 5 : Math.sin(sampleY * 1.4) * 5) + grain;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'jacquard': {
          // Art Deco faceted diamond relief
          const ax = Math.abs((((sampleX % 24) + 24) % 24) - 12);
          const ay = Math.abs((((sampleY % 24) + 24) % 24) - 12);
          const ring = Math.abs(ax + ay - 11) < 2.2 || (ax < 3 && ay < 3);
          const inner = ax + ay < 8;
          const t = ring ? 0.68 : inner ? 0.28 : 0.06;
          [r, g, b] = mixRgb(base, accent, t);
          const relief = ring ? 10 : Math.sin((sampleX - sampleY) * 1.2) * 5;
          r += relief + grain * 0.85;
          g += relief + grain * 0.85;
          b += relief + grain * 0.85;
          break;
        }
        case 'chenille': {
          const cord = Math.sin(sampleY * 1.15);
          const fuzz = Math.sin(sampleX * 0.85 + sampleY * 0.3) * 0.5;
          const marl = rand() > 0.72 ? 0.45 : 0.16;
          [r, g, b] = mixRgb(base, accent, Math.max(0, Math.min(1, marl + fuzz * 0.18)));
          const d = cord * 9 + grain * 1.3;
          r += d;
          g += d;
          b += d;
          break;
        }
        case 'satin': {
          const sheen = Math.sin(nx * Math.PI * 1.2 + ny * 0.7) * 16;
          const fine = Math.sin(sampleX * 2.2) * 2.5 + grain * 0.45;
          [r, g, b] = mixRgb(base, accent, 0.15 + (1 - ny) * 0.12);
          r += sheen + fine;
          g += sheen + fine;
          b += sheen + fine;
          break;
        }
        case 'canvas':
        default: {
          const over = ((gx + gy) & 1) === 0 ? 6 : -6;
          const thread = Math.sin(sampleX * 1.8) * 4 + Math.sin(sampleY * 1.8) * 4;
          [r, g, b] = mixRgb(base, accent, ((gx + gy) & 1) === 0 ? 0.08 : 0.26);
          const d = over + thread + grain * 0.85;
          r += d;
          g += d;
          b += d;
          break;
        }
      }

      // Soft studio lighting vignette for flat & closeup views
      if (view === 'flat') {
        const light = 1.04 - (nx * 0.07 + ny * 0.06);
        r = r * light;
        g = g * light;
        b = b * light;
      } else if (view === 'closeup') {
        const dx = nx - 0.5;
        const dy = ny - 0.5;
        const radial = 1.06 - (dx * dx + dy * dy) * 0.34;
        r = r * radial;
        g = g * radial;
        b = b * radial;
      } else {
        // Apply drape shading + soft backlit glow for sheers/light-filtering
        const backlit =
          opacity === 'sheer' ? 16 : opacity === 'light-filtering' ? 6 : 0;
        r = r * foldShade + foldSpec + backlit;
        g = g * foldShade + foldSpec + backlit * 0.95;
        b = b * foldShade + foldSpec + backlit * 0.85;
      }

      const idx = (y * w + x) * 4;
      data[idx] = clamp(r);
      data[idx + 1] = clamp(g);
      data[idx + 2] = clamp(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Subtle top heading tape impression in Drape view
  if (view === 'drape') {
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.09);
    grad.addColorStop(0, 'rgba(20, 18, 15, 0.22)');
    grad.addColorStop(1, 'rgba(20, 18, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.09);
  }

  // Subtle macro depth-of-field edge & scale hairlines in Flat view
  if (view === 'flat') {
    const borderGrad = ctx.createLinearGradient(0, 0, w, h);
    borderGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
    borderGrad.addColorStop(1, 'rgba(20,18,15,0.10)');
    ctx.fillStyle = borderGrad;
    ctx.fillRect(0, 0, w, h);
  }

  const url = canvas.toDataURL('image/jpeg', 0.88);
  // Prevent unbounded cache growth
  if (swatchCache.size > 260) {
    const firstKey = swatchCache.keys().next().value;
    if (firstKey) swatchCache.delete(firstKey);
  }
  swatchCache.set(key, url);
  return url;
}

function clampIdx(i: number, max: number): number {
  if (i < 0) return 0;
  if (i >= max) return max - 1;
  return i;
}

export function FabricSwatch({
  hex,
  accentHex,
  weave,
  opacity = 'light-filtering',
  view = 'flat',
  photoUrl,
  className = '',
  label,
}: FabricSwatchProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  useEffect(() => {
    if (photoUrl && !photoFailed) return;
    const dims =
      view === 'closeup'
        ? { w: 320, h: 320 }
        : view === 'drape'
          ? { w: 360, h: 420 }
          : { w: 280, h: 280 };

    const dataUrl = renderSwatchDataUrl(hex, accentHex, weave, opacity, view, dims.w, dims.h);
    if (imgRef.current && dataUrl) {
      imgRef.current.src = dataUrl;
    }
  }, [hex, accentHex, weave, opacity, view, photoUrl, photoFailed]);

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ backgroundColor: hex }}
      aria-label={label}
    >
      {photoUrl && !photoFailed && view === 'flat' ? (
        <img
          src={photoUrl}
          alt={label ?? 'Fabric product photograph'}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setPhotoFailed(true)}
          className="w-full h-full object-cover block"
          draggable={false}
        />
      ) : (
        <img
          ref={imgRef}
          alt={label ?? 'Fabric swatch texture'}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover block"
          draggable={false}
        />
      )}
    </div>
  );
}
