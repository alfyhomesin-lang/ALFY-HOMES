import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_COVER_OBJECTS } from '../lib/firestoreService';
import { MEDIA_ASSETS, type CoverObjectItem } from '../types';

interface CoverPageProps {
  coverObjects?: CoverObjectItem[];
  onTransitionStart: () => void;
  onTransitionComplete: () => void;
  onImmediateExit: () => void;
  onOpenAccount: () => void;
}

const DRAPERY_MARK_PRIMARY = '/brand/alfy_drapery_mark_colour.png';

const OBJECT_CYCLE_MS = 2000;
const STITCH_DURATION_MS = 2520;

const STITCH_SEGMENTS = 48;
const STITCH_STEP_H = 20;
const STITCH_VIEWBOX_H = STITCH_SEGMENTS * STITCH_STEP_H;

const CENTER_LOCKSTITCH_PATH_D = Array.from({ length: STITCH_SEGMENTS }, (_, idx) => {
  const y0 = idx * STITCH_STEP_H;
  const prefix = idx === 0 ? `M 40 ${y0} ` : '';
  return `${prefix}L 36.2 ${y0 + 5.5} L 43.8 ${y0 + 13.5} L 40 ${y0 + 18} L 40 ${y0 + STITCH_STEP_H}`;
}).join(' ');

const STITCH_PUNCTURE_Y = Array.from(
  { length: STITCH_SEGMENTS },
  (_, idx) => idx * STITCH_STEP_H + 10
);

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function loadImageUrl(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(src);
      } else {
        reject(new Error(`Empty image: ${src}`));
      }
    };
    img.onerror = () => reject(new Error(`Failed image: ${src}`));
    img.src = src;
  });
}

let cachedFallbackDraperyMark: string | null = null;

function buildFallbackDraperyMarkOnly(): Promise<string> {
  if (cachedFallbackDraperyMark) return Promise.resolve(cachedFallbackDraperyMark);

  return new Promise((resolve, reject) => {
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
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        const frame = ctx.getImageData(0, 0, w, h);
        const d = frame.data;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const inCornerSpeck = x > w * 0.88 && y > h * 0.88;
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (inCornerSpeck || lum >= 202) {
              d[i + 3] = 0;
            } else {
              const alpha = Math.max(0, Math.min(1, (202 - lum) / 92));
              d[i] = 43;
              d[i + 1] = 43;
              d[i + 2] = 43;
              d[i + 3] = Math.round(alpha * 255);
            }
          }
        }
        ctx.putImageData(frame, 0, 0);

        let minX = w - 1;
        let maxX = 0;
        let minY = h - 1;
        let maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 38) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        const totalH = Math.max(1, maxY - minY);
        const searchStart = Math.round(minY + totalH * 0.42);
        const searchEnd = Math.round(minY + totalH * 0.7);
        let bestGapStart = -1;
        let bestGapLen = 0;
        let curGapStart = -1;
        let curGapLen = 0;

        for (let y = searchStart; y <= searchEnd; y++) {
          let rowInk = 0;
          for (let x = minX; x <= maxX; x++) {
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

        const cropBottom =
          bestGapLen >= 2 && bestGapStart >= 0
            ? Math.round(bestGapStart + bestGapLen / 2)
            : Math.round(minY + totalH * 0.56);

        let eMinX = maxX;
        let eMaxX = minX;
        let eMinY = cropBottom;
        let eMaxY = minY;
        for (let y = minY; y <= cropBottom; y++) {
          for (let x = minX; x <= maxX; x++) {
            if (d[(y * w + x) * 4 + 3] > 38) {
              if (x < eMinX) eMinX = x;
              if (x > eMaxX) eMaxX = x;
              if (y < eMinY) eMinY = y;
              if (y > eMaxY) eMaxY = y;
            }
          }
        }

        if (eMaxX > eMinX && eMaxY > eMinY) {
          const pad = Math.round(Math.max(eMaxX - eMinX, eMaxY - eMinY) * 0.03);
          const sx = Math.max(0, eMinX - pad);
          const sy = Math.max(0, eMinY - pad);
          const sw = Math.min(w - sx, eMaxX - eMinX + pad * 2);
          const sh = Math.min(h - sy, eMaxY - eMinY + pad * 2);
          const cropped = document.createElement('canvas');
          cropped.width = sw;
          cropped.height = sh;
          const cctx = cropped.getContext('2d');
          if (cctx) {
            cctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            cachedFallbackDraperyMark = cropped.toDataURL('image/png');
            resolve(cachedFallbackDraperyMark);
            return;
          }
        }

        reject(new Error('Emblem bounds missing'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Fallback logo load error'));
    img.src = MEDIA_ASSETS.logo;
  });
}

export function CoverPage({
  coverObjects,
  onTransitionStart,
  onTransitionComplete,
  onImmediateExit,
  onOpenAccount,
}: CoverPageProps) {
  const activeItems = useMemo<CoverObjectItem[]>(
    () => (coverObjects !== undefined ? coverObjects : DEFAULT_COVER_OBJECTS),
    [coverObjects]
  );
  const [logoSrc, setLogoSrc] = useState<string | null>(DRAPERY_MARK_PRIMARY);
  const [objectSrcs, setObjectSrcs] = useState<Record<string, string | null>>(() => {
    const map: Record<string, string | null> = {};
    for (const item of activeItems) {
      map[item.id] = item.imageUrl;
    }
    return map;
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(0);
  const [isStitching, setIsStitching] = useState(false);

  const actionLockRef = useRef(false);
  const exitedRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);

  const triggerImmediateExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    actionLockRef.current = true;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    onImmediateExit();
  }, [onImmediateExit]);

  // With reduced motion on, open the homepage directly without animation
  useEffect(() => {
    if (isReducedMotionPreferred()) {
      triggerImmediateExit();
      return;
    }
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      if (mq.matches) {
        triggerImmediateExit();
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [triggerImmediateExit]);

  // Preload exact public/brand/* assets; never block Enter if an image fails
  useEffect(() => {
    let cancelled = false;

    loadImageUrl(DRAPERY_MARK_PRIMARY)
      .then((src) => {
        if (!cancelled) setLogoSrc(src);
      })
      .catch(() =>
        buildFallbackDraperyMarkOnly()
          .then((markUrl) => {
            if (!cancelled) setLogoSrc(markUrl);
          })
          .catch(() => {
            if (!cancelled) setLogoSrc(null);
          })
      );

    activeItems.forEach((item) => {
      setObjectSrcs((prev) =>
        item.id in prev ? prev : { ...prev, [item.id]: item.imageUrl }
      );
      loadImageUrl(item.imageUrl)
        .then((src) => {
          if (!cancelled) {
            setObjectSrcs((prev) => ({ ...prev, [item.id]: src }));
          }
        })
        .catch(() => {
          if (item.fallbackSrc) {
            loadImageUrl(item.fallbackSrc)
              .then((fb) => {
                if (!cancelled) {
                  setObjectSrcs((prev) => ({ ...prev, [item.id]: fb }));
                }
              })
              .catch(() => {
                if (!cancelled) {
                  setObjectSrcs((prev) => ({ ...prev, [item.id]: null }));
                }
              });
          } else if (!cancelled) {
            setObjectSrcs((prev) => ({ ...prev, [item.id]: null }));
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [activeItems]);

  // Rotate configured cover objects every 2 seconds
  useEffect(() => {
    if (isStitching || activeItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const safeCur = current % activeItems.length;
        setPrevIndex(safeCur);
        return (safeCur + 1) % activeItems.length;
      });
    }, OBJECT_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [isStitching, activeItems.length]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const handleEnterShowroom = () => {
    if (actionLockRef.current || exitedRef.current) return;
    actionLockRef.current = true;

    if (isReducedMotionPreferred()) {
      triggerImmediateExit();
      return;
    }

    setIsStitching(true);
    onTransitionStart();

    transitionTimerRef.current = window.setTimeout(() => {
      if (!exitedRef.current) {
        exitedRef.current = true;
        onTransitionComplete();
      }
    }, STITCH_DURATION_MS);
  };

  const handleSkip = () => {
    if (actionLockRef.current || exitedRef.current) return;
    triggerImmediateExit();
  };

  const handleSignIn = () => {
    if (actionLockRef.current || exitedRef.current) return;
    exitedRef.current = true;
    actionLockRef.current = true;
    onOpenAccount();
  };

  const safeActiveIndex =
    activeItems.length > 0 ? activeIndex % activeItems.length : 0;
  const safePrevIndex =
    activeItems.length > 0 ? prevIndex % activeItems.length : 0;
  const activeObject = activeItems[safeActiveIndex] ?? null;

  return (
    <div
      data-testid="cover-screen"
      data-stitching={isStitching ? 'true' : 'false'}
      data-active-object={activeObject?.id ?? 'none'}
      className="fixed inset-0 z-[100] h-[100dvh] w-full max-w-full overflow-hidden select-none"
    >
      {/* Full-screen Ivory Cover Canvas (#F7F2EA + soft warm spotlight + subtle floor) */}
      <div
        className={`relative h-full w-full bg-[#F7F2EA] text-[#2B2B2B] flex flex-col items-center justify-between ${
          isStitching ? 'cover-ivory-exiting pointer-events-none' : ''
        }`}
        style={{
          paddingTop: 'max(env(safe-area-inset-top), 12px)',
          paddingBottom: 'max(env(safe-area-inset-bottom), 14px)',
        }}
      >
        {/* Warm showroom spotlight & subtle horizon floor (no boxes behind objects) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 74% 56% at 50% 47%, rgba(255, 252, 246, 0.96) 0%, rgba(242, 232, 214, 0.54) 46%, rgba(247, 242, 234, 0) 78%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background:
              'linear-gradient(180deg, rgba(247, 242, 234, 0) 0%, rgba(235, 226, 210, 0.52) 45%, rgba(224, 212, 192, 0.68) 100%)',
          }}
        />

        {/* 1. BIG Drapery Logo Only (45% width on mobile, 260px on desktop, no text) */}
        <div
          className={`relative z-10 w-full px-4 flex justify-center shrink-0 pt-0.5 sm:pt-2 transition-opacity duration-300 ease-out ${
            isStitching ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {logoSrc ? (
            <img
              src={logoSrc}
              alt="ALFY HOMES"
              draggable={false}
              onError={() => {
                if (logoSrc === DRAPERY_MARK_PRIMARY) {
                  void buildFallbackDraperyMarkOnly()
                    .then((url) => setLogoSrc(url))
                    .catch(() => setLogoSrc(null));
                } else {
                  setLogoSrc(null);
                }
              }}
              className="w-[40vw] max-w-[220px] max-h-[11dvh] sm:max-h-[13dvh] h-auto object-contain block pointer-events-none"
            />
          ) : (
            <div className="h-[7dvh]" aria-hidden="true" />
          )}
        </div>

        {/* 2. Large 3D Stage */}
        <div
          className={`relative z-10 w-full flex-1 min-h-0 flex flex-col items-center px-2 pt-1 pb-1 sm:px-5 sm:pt-2 sm:pb-1 transition-opacity duration-300 ease-out ${
            isStitching ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {activeItems.length > 0 ? (
            <>
              <div className="relative flex-1 min-h-0 w-full max-w-[98vw] sm:max-w-[900px] lg:max-w-[1160px] flex flex-col items-center [perspective:1200px]">
                <div className="relative flex-1 min-h-0 w-full flex items-center justify-center [transform-style:preserve-3d] z-10">
                  <div className="relative w-full h-full flex items-center justify-center [transform-style:preserve-3d]">
                    {activeItems.map((item, idx) => {
                      const src = objectSrcs[item.id] ?? item.imageUrl;
                      const isActive = idx === safeActiveIndex;
                      const isExiting =
                        idx === safePrevIndex && safePrevIndex !== safeActiveIndex;

                      const transitionClass = isActive
                        ? 'opacity-100 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]'
                        : isExiting
                          ? 'opacity-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]'
                          : 'opacity-0 transition-none';

                      const stageTransform = isActive
                        ? 'perspective(1200px) rotateY(0deg) translate3d(0, 0, 0) scale(1)'
                        : isExiting
                          ? 'perspective(1200px) rotateY(28deg) translate3d(-18px, 0, -24px) scale(0.94)'
                          : 'perspective(1200px) rotateY(-28deg) translate3d(18px, 0, -24px) scale(0.94)';

                      if (!src) return null;

                      return (
                        <div
                          key={item.id}
                          aria-hidden={!isActive}
                          className={`absolute inset-0 flex items-center justify-center pointer-events-none ${transitionClass}`}
                          style={{ transform: stageTransform }}
                        >
                          <div
                            className={`w-full h-full flex items-center justify-center ${
                              isActive ? 'cover-object-float' : ''
                            }`}
                          >
                            <img
                              src={src}
                              alt={isActive ? item.label : ''}
                              draggable={false}
                              onError={() => {
                                if (item.fallbackSrc && src !== item.fallbackSrc) {
                                  setObjectSrcs((prev) => ({
                                    ...prev,
                                    [item.id]: item.fallbackSrc ?? null,
                                  }));
                                } else {
                                  setObjectSrcs((prev) => ({
                                    ...prev,
                                    [item.id]: null,
                                  }));
                                }
                              }}
                              className="w-full h-full max-h-[58dvh] sm:max-h-[62dvh] lg:max-h-[66dvh] max-w-full object-contain object-center pointer-events-none drop-shadow-[0_20px_28px_rgba(43,43,43,0.12)]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Soft shadow directly under the floating object */}
                <div
                  aria-hidden="true"
                  className="cover-floor-shadow pointer-events-none w-[66%] max-w-[440px] h-[16px] sm:h-[22px] shrink-0"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(43, 43, 43, 0.24) 0%, rgba(43, 43, 43, 0.09) 46%, rgba(43, 43, 43, 0) 75%)',
                  }}
                />
              </div>

              {/* Per-item synchronized caption (fixed grid stack, zero layout jump) */}
              <div
                aria-live="polite"
                className="grid w-full max-w-[340px] sm:max-w-[540px] text-center pt-1 pb-0.5 shrink-0"
              >
                {activeItems.map((item, idx) => {
                  const isActive = idx === safeActiveIndex;
                  return (
                    <div
                      key={item.id}
                      aria-hidden={!isActive}
                      className={`col-start-1 row-start-1 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-1.5 pointer-events-none'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2 mb-0.5">
                        <span className="h-[1px] w-6 bg-gradient-to-r from-transparent to-[#B08D57]/65" />
                        <span className="w-1.5 h-1.5 rotate-45 border border-[#B08D57]/80" />
                        <span className="h-[1px] w-6 bg-gradient-to-l from-transparent to-[#B08D57]/65" />
                      </div>
                      {item.craft && (
                        <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#84622F] leading-tight">
                          {item.craft}
                        </p>
                      )}
                      {item.title && (
                        <p className="mt-0.5 text-[15px] sm:text-lg font-semibold tracking-[-0.015em] text-[#2B2B2B] leading-tight">
                          {item.title}
                        </p>
                      )}
                      {item.subtitle && (
                        <p className="mt-0.5 text-xs sm:text-[13px] text-[#5C5852] leading-snug">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center" aria-hidden="true" />
          )}
        </div>

        {/* 3 & 4. Tagline + Wine Button ("Enter the showroom") with Gold Border + Sign in & Skip */}
        <div
          className={`relative z-10 w-full px-4 shrink-0 flex flex-col items-center gap-1 pt-0.5 transition-opacity duration-300 ease-out ${
            isStitching ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <p className="font-editorial-serif italic text-[15px] sm:text-[19px] text-[#7A1F32] leading-tight tracking-[0.01em] text-center">
            Let&apos;s furnish your home
          </p>

          <button
            type="button"
            onClick={handleEnterShowroom}
            disabled={isStitching}
            className="inline-flex items-center justify-center bg-[#7A1F32] hover:bg-[#611827] active:bg-[#521320] active:scale-[0.985] text-[#F7F2EA] border border-[#B08D57] ring-1 ring-inset ring-[#EED7A1]/25 px-9 sm:px-11 min-h-[46px] sm:min-h-[48px] text-xs sm:text-[13px] font-semibold tracking-[0.16em] uppercase transition-[colors,transform] duration-200 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(122,31,50,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F32]"
          >
            Enter the showroom
          </button>

          <div className="flex items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isStitching}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3 text-[11px] sm:text-xs font-medium tracking-[0.15em] uppercase text-[#2B2B2B] hover:text-[#7A1F32] underline decoration-[#B08D57]/85 underline-offset-4 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F32]"
            >
              Sign in
            </button>
            <span aria-hidden="true" className="text-xs text-[#B08D57]">
              ·
            </span>
            <button
              type="button"
              onClick={handleSkip}
              disabled={isStitching}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3 text-[11px] sm:text-xs font-medium tracking-[0.15em] uppercase text-[#5C5852] hover:text-[#7A1F32] underline decoration-[#B08D57]/85 underline-offset-4 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F32]"
            >
              Skip
            </button>
          </div>
        </div>
      </div>

      {/* Stitching Animation (~2.52s): Woven Wine Panels + Live Sewing Machine Needle + Lockstitch Seam */}
      {isStitching && (
        <div
          aria-hidden="true"
          data-testid="cover-stitching-overlay"
          className="fixed inset-0 z-[110] pointer-events-none overflow-hidden"
        >
          {/* Left & Right Woven Wine Fabric Panels with tailored centre fold edge */}
          <div className="cover-panel-left wine-woven-panel absolute top-0 bottom-0 left-0 w-[50.25%] shadow-[inset_-16px_0_30px_rgba(32,4,10,0.34)]" />
          <div className="cover-panel-right wine-woven-panel absolute top-0 bottom-0 right-0 w-[50.25%] shadow-[inset_16px_0_30px_rgba(32,4,10,0.34)]" />

          {/* Centre Join: Layered Haute-Couture Lockstitch Seam + Plunging Sewing Machine Needle */}
          <div className="cover-seam-group absolute top-[4%] bottom-[4%] left-1/2 -translate-x-1/2 w-20 overflow-visible">
            <svg
              viewBox={`0 0 80 ${STITCH_VIEWBOX_H}`}
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible"
            >
              <defs>
                <mask id="alfy-seam-reveal-mask">
                  <path
                    d={`M 40 0 L 40 ${STITCH_VIEWBOX_H}`}
                    stroke="#FFFFFF"
                    strokeWidth="80"
                    strokeLinecap="butt"
                    pathLength={1000}
                    className="cover-stitch-path"
                  />
                </mask>
              </defs>

              <g mask="url(#alfy-seam-reveal-mask)">
                {/* Fine recessed centre seam crease between the two wine panels */}
                <line
                  x1="40"
                  y1="0"
                  x2="40"
                  y2={STITCH_VIEWBOX_H}
                  stroke="#320610"
                  strokeWidth="1.6"
                  opacity="0.72"
                />

                {/* Top & Bottom Tailored Bar-Tack Reinforcements */}
                <line
                  x1="31"
                  y1="6"
                  x2="49"
                  y2="6"
                  stroke="#D9BC82"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                <line
                  x1="31"
                  y1={STITCH_VIEWBOX_H - 6}
                  x2="49"
                  y2={STITCH_VIEWBOX_H - 6}
                  stroke="#D9BC82"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />

                {/* Twin Parallel Lockstitch Topstitching Rails (with under-shadow for fabric depth) */}
                <line
                  x1="34"
                  y1="10"
                  x2="34"
                  y2={STITCH_VIEWBOX_H - 10}
                  stroke="#2B040D"
                  strokeWidth="2.2"
                  strokeDasharray="10 6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.5"
                />
                <line
                  x1="34"
                  y1="9"
                  x2="34"
                  y2={STITCH_VIEWBOX_H - 10}
                  stroke="#B08D57"
                  strokeWidth="1.45"
                  strokeDasharray="10 6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                <line
                  x1="46"
                  y1="10"
                  x2="46"
                  y2={STITCH_VIEWBOX_H - 10}
                  stroke="#2B040D"
                  strokeWidth="2.2"
                  strokeDasharray="10 6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.5"
                />
                <line
                  x1="46"
                  y1="9"
                  x2="46"
                  y2={STITCH_VIEWBOX_H - 10}
                  stroke="#B08D57"
                  strokeWidth="1.45"
                  strokeDasharray="10 6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />

                {/* Needle-entry puncture dimples down the join */}
                {STITCH_PUNCTURE_Y.map((py) => (
                  <circle
                    key={py}
                    cx="40"
                    cy={py}
                    r="0.9"
                    fill="#26030B"
                    opacity="0.7"
                  />
                ))}

                {/* Centre Couture Lockweave Stitch (depth shadow + gold thread + silk highlight) */}
                <path
                  d={CENTER_LOCKSTITCH_PATH_D}
                  transform="translate(0, 1.4)"
                  fill="none"
                  stroke="#2B040D"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.52"
                />
                <path
                  d={CENTER_LOCKSTITCH_PATH_D}
                  fill="none"
                  stroke="#B08D57"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={CENTER_LOCKSTITCH_PATH_D}
                  fill="none"
                  stroke="#F4DEAB"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.82"
                />
              </g>
            </svg>

            {/* Full-Height Carrier: Slim Gold Needle tracking the advancing stitch join */}
            <div className="cover-needle-carrier absolute inset-0 overflow-visible">
              <div
                data-testid="cover-gold-needle"
                className="cover-needle-visibility absolute bottom-0 left-1/2 -translate-x-1/2 w-[18px] h-[54px]"
              >
                <svg
                  viewBox="0 0 18 54"
                  className="w-full h-full overflow-visible drop-shadow-[0_4px_8px_rgba(24,4,9,0.45)]"
                >
                  <defs>
                    <linearGradient id="alfy-slim-gold-needle" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#8E6C34" />
                      <stop offset="50%" stopColor="#F5E2B8" />
                      <stop offset="100%" stopColor="#6E5122" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 9 2 C 10.6 2 11.4 4.2 11.1 7.5 L 9.5 48 L 9 53 L 8.5 48 L 6.9 7.5 C 6.6 4.2 7.4 2 9 2 Z"
                    fill="url(#alfy-slim-gold-needle)"
                    stroke="#3E2A10"
                    strokeWidth="0.45"
                  />
                  <ellipse cx="9" cy="8.5" rx="0.7" ry="2.6" fill="#7A1F32" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
