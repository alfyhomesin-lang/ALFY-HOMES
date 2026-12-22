import { useEffect, useState } from 'react';
import { MEDIA_ASSETS } from '../types';

export type LogoTone = 'dark' | 'light';
export type LogoVariant = 'full' | 'horizontal';

interface BrandLogoProps {
  tone?: LogoTone;
  variant?: LogoVariant;
  className?: string;
  alt?: string;
  decorative?: boolean;
}

const cachedLogos: Partial<Record<string, string>> = {};
const inflight: Partial<Record<string, Promise<string | null>>> = {};

function findTightInkBounds(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = x1;
  let minY = y1;
  let maxX = x0;
  let maxY = y0;
  let found = false;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 40) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return found && maxX > minX && maxY > minY
    ? { minX, minY, maxX, maxY }
    : null;
}

function buildTransparentLogo(
  tone: LogoTone,
  variant: LogoVariant
): Promise<string | null> {
  const cacheKey = `${tone}:${variant}`;
  if (cachedLogos[cacheKey]) return Promise.resolve(cachedLogos[cacheKey]!);
  if (inflight[cacheKey]) return inflight[cacheKey]!;

  const promise = new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const frame = ctx.getImageData(0, 0, w, h);
        const d = frame.data;

        const targetR = tone === 'light' ? 255 : 0;
        const targetG = tone === 'light' ? 255 : 0;
        const targetB = tone === 'light' ? 255 : 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            // Suppress light paper background and any bottom-right studio mark speck
            const inCornerSpeck = x > w * 0.88 && y > h * 0.88;
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (inCornerSpeck || lum >= 202) {
              d[i + 3] = 0;
            } else {
              const rawAlpha = (202 - lum) / 92;
              const alpha = Math.max(0, Math.min(1, rawAlpha));
              d[i] = targetR;
              d[i + 1] = targetG;
              d[i + 2] = targetB;
              d[i + 3] = Math.round(alpha * 255);
            }
          }
        }

        ctx.putImageData(frame, 0, 0);

        const fullBounds = findTightInkBounds(d, w, h, 0, 0, w - 1, h - 1);
        if (!fullBounds) {
          const fallbackUrl = canvas.toDataURL('image/png');
          cachedLogos[cacheKey] = fallbackUrl;
          resolve(fallbackUrl);
          return;
        }

        if (variant === 'horizontal') {
          // Locate cleanest empty horizontal gap between upper draped-'A' emblem and lower 'ALFY / HOMES' wordmark
          const totalH = fullBounds.maxY - fullBounds.minY;
          const searchStart = Math.round(fullBounds.minY + totalH * 0.44);
          const searchEnd = Math.round(fullBounds.minY + totalH * 0.7);

          let bestGapStart = -1;
          let bestGapLen = 0;
          let curGapStart = -1;
          let curGapLen = 0;

          for (let y = searchStart; y <= searchEnd; y++) {
            let rowInk = 0;
            for (let x = fullBounds.minX; x <= fullBounds.maxX; x++) {
              if (d[(y * w + x) * 4 + 3] > 38) rowInk += 1;
            }
            if (rowInk <= 1) {
              if (curGapStart === -1) curGapStart = y;
              curGapLen += 1;
              if (curGapLen > bestGapLen) {
                bestGapLen = curGapLen;
                bestGapStart = curGapStart;
              }
            } else {
              curGapStart = -1;
              curGapLen = 0;
            }
          }

          if (bestGapLen >= 2 && bestGapStart >= 0) {
            const splitY = Math.round(bestGapStart + bestGapLen / 2);
            const emblemBox = findTightInkBounds(
              d,
              w,
              h,
              fullBounds.minX,
              fullBounds.minY,
              fullBounds.maxX,
              splitY
            );
            const wordmarkBox = findTightInkBounds(
              d,
              w,
              h,
              fullBounds.minX,
              splitY + 1,
              fullBounds.maxX,
              fullBounds.maxY
            );

            if (emblemBox && wordmarkBox) {
              const eW = emblemBox.maxX - emblemBox.minX + 1;
              const eH = emblemBox.maxY - emblemBox.minY + 1;
              const wmW = wordmarkBox.maxX - wordmarkBox.minX + 1;
              const wmH = wordmarkBox.maxY - wordmarkBox.minY + 1;

              // Composite emblem and full stacked 'ALFY / HOMES' wordmark side by side with untouched aspect ratios
              const outH = Math.max(eH, Math.round(wmH * 1.18));
              const padY = Math.round(outH * 0.04);
              const eTargetH = outH - padY * 2;
              const eTargetW = Math.round((eW / eH) * eTargetH);

              const wmTargetH = Math.round(eTargetH * 0.84);
              const wmTargetW = Math.round((wmW / wmH) * wmTargetH);

              const gap = Math.round(eTargetH * 0.24);
              const outW = eTargetW + gap + wmTargetW;

              const horiz = document.createElement('canvas');
              horiz.width = outW;
              horiz.height = outH;
              const hctx = horiz.getContext('2d');
              if (hctx) {
                hctx.imageSmoothingEnabled = true;
                hctx.imageSmoothingQuality = 'high';
                hctx.drawImage(
                  canvas,
                  emblemBox.minX,
                  emblemBox.minY,
                  eW,
                  eH,
                  0,
                  padY,
                  eTargetW,
                  eTargetH
                );
                const wmY = Math.round((outH - wmTargetH) / 2);
                hctx.drawImage(
                  canvas,
                  wordmarkBox.minX,
                  wordmarkBox.minY,
                  wmW,
                  wmH,
                  eTargetW + gap,
                  wmY,
                  wmTargetW,
                  wmTargetH
                );
                const url = horiz.toDataURL('image/png');
                cachedLogos[cacheKey] = url;
                resolve(url);
                return;
              }
            }
          }
        }

        // Full vertical lockup with tight margins
        const pad = Math.round(
          Math.max(fullBounds.maxX - fullBounds.minX, fullBounds.maxY - fullBounds.minY) *
            0.02
        );
        const sx = Math.max(0, fullBounds.minX - pad);
        const sy = Math.max(0, fullBounds.minY - pad);
        const sw = Math.min(w - sx, fullBounds.maxX - fullBounds.minX + pad * 2);
        const sh = Math.min(h - sy, fullBounds.maxY - fullBounds.minY + pad * 2);

        const cropped = document.createElement('canvas');
        cropped.width = sw;
        cropped.height = sh;
        const cctx = cropped.getContext('2d');
        if (cctx) {
          cctx.imageSmoothingEnabled = true;
          cctx.imageSmoothingQuality = 'high';
          cctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
          const url = cropped.toDataURL('image/png');
          cachedLogos[cacheKey] = url;
          resolve(url);
          return;
        }

        const url = canvas.toDataURL('image/png');
        cachedLogos[cacheKey] = url;
        resolve(url);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = MEDIA_ASSETS.logo;
  });

  inflight[cacheKey] = promise;
  return promise;
}

export function BrandLogo({
  tone = 'dark',
  variant = 'full',
  className = '',
  alt = 'ALFY HOMES logo',
  decorative = false,
}: BrandLogoProps) {
  const cacheKey = `${tone}:${variant}`;
  const [src, setSrc] = useState<string | null>(() => cachedLogos[cacheKey] ?? null);

  useEffect(() => {
    let active = true;
    if (cachedLogos[cacheKey]) {
      setSrc(cachedLogos[cacheKey]!);
      return;
    }
    buildTransparentLogo(tone, variant).then((url) => {
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [cacheKey, tone, variant]);

  if (!src) {
    return (
      <span
        aria-hidden={decorative}
        className={`inline-block shrink-0 ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      data-logo-tone={tone}
      data-logo-variant={variant}
      referrerPolicy="no-referrer"
      draggable={false}
      className={`object-contain block select-none ${className}`}
    />
  );
}
