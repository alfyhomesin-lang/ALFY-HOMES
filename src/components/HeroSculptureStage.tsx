import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MoveHorizontal, Pause, Play, RotateCw } from 'lucide-react';
import {
  HERO_COLOR_COMBINATIONS,
  HERO_FABRIC_PRESETS,
  HERO_FURNITURE_OPTIONS,
  isWebGLAvailable,
  mountHeroThreeScene,
  type HeroColorComboId,
  type HeroFabricSwatchId,
  type HeroFurniturePieceId,
  type HeroThreeController,
} from '../lib/threeFabricEngine';
import { MEDIA_ASSETS, type CollectionFilters } from '../types';

interface HeroSculptureStageProps {
  theme?: 'light' | 'dark';
  initialColorCombo?: HeroColorComboId;
  onBrowseMaterial?: (partial: Partial<CollectionFilters>) => void;
}

const PIECE_DEFAULT_IMAGES: Record<
  HeroFurniturePieceId,
  { src: string; alt: string }
> = {
  sofa: {
    src: MEDIA_ASSETS.cutoutLuxurySofa,
    alt: 'Modular curved three-seater luxury sofa upholstered in greige bouclé with espresso cushions',
  },
  curtains: {
    src: MEDIA_ASSETS.cutoutCurtainPair,
    alt: 'Full-length double-layer stone-taupe Belgian linen and pewter sheer curtain pair',
  },
  chair: {
    src: MEDIA_ASSETS.heroArchitecturalChair,
    alt: 'Sculptural ivory bouclé lounge chair framed beside stone linen drapery',
  },
  accent: {
    src: MEDIA_ASSETS.cutoutAccentChair,
    alt: 'Sculpted wingback accent armchair tailored in brushed espresso suede with bronze piping',
  },
  bolts: {
    src: MEDIA_ASSETS.cutoutCushionsRolls,
    alt: 'Upright furnishing fabric bolts paired with stacked jacquard and velvet cushions',
  },
};

const SWATCH_OVERRIDE_IMAGES: Partial<
  Record<HeroFabricSwatchId, { src: string; alt: string }>
> = {
  linen: {
    src: MEDIA_ASSETS.flowingLinenDrape,
    alt: 'Heavy Belgian raw oat linen cloth cascading in vertical folds beside sunlight',
  },
  velvet: {
    src: MEDIA_ASSETS.editorialGalleryVelvet,
    alt: 'Sculptural modular sofa tailored in matte cut-pile charcoal velvet',
  },
  suede: {
    src: MEDIA_ASSETS.render3dAccentChair,
    alt: 'Wingback accent armchair tailored in rich brushed espresso suede with fine piping',
  },
  chenille: {
    src: MEDIA_ASSETS.suedeChenilleLeatherStudy,
    alt: 'Tactile chenille and brushed upholstery cuttings arranged in gallery studio light',
  },
  jacquard: {
    src: MEDIA_ASSETS.velvetJacquardMacro,
    alt: 'Architectural jacquard weave closeup showing raised woven diamond relief',
  },
};

const AUTO_SEQUENCE: {
  piece: HeroFurniturePieceId;
  swatch: HeroFabricSwatchId;
  combo: HeroColorComboId;
}[] = [
  { piece: 'sofa', swatch: 'boucle', combo: 'ivory-espresso' },
  { piece: 'curtains', swatch: 'linen', combo: 'sandstone-taupe' },
  { piece: 'accent', swatch: 'velvet', combo: 'sage-oat' },
  { piece: 'chair', swatch: 'suede', combo: 'terracotta-cream' },
  { piece: 'bolts', swatch: 'velvet', combo: 'burgundy-blush' },
  { piece: 'sofa', swatch: 'chenille', combo: 'midnight-camel' },
  { piece: 'curtains', swatch: 'velvet', combo: 'charcoal-champagne' },
  { piece: 'accent', swatch: 'velvet', combo: 'moss-amber' },
  { piece: 'chair', swatch: 'linen', combo: 'slate-chalk' },
  { piece: 'bolts', swatch: 'jacquard', combo: 'obsidian-bone' },
];

export function HeroSculptureStage({
  theme = 'light',
  initialColorCombo = 'ivory-espresso',
  onBrowseMaterial,
}: HeroSculptureStageProps) {
  const [activePiece, setActivePiece] = useState<HeroFurniturePieceId>('sofa');
  const [activeSwatch, setActiveSwatch] = useState<HeroFabricSwatchId>('boucle');
  const [activeColorCombo, setActiveColorCombo] =
    useState<HeroColorComboId>(initialColorCombo);
  const [autoRotating, setAutoRotating] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [use3D, setUse3D] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HeroThreeController | null>(null);
  const sequenceIndexRef = useRef(0);

  useEffect(() => {
    setActiveColorCombo(initialColorCombo);
  }, [initialColorCombo]);

  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopMq = window.matchMedia('(min-width: 768px)');
    const saveData = Boolean(
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        ?.saveData
    );

    const evaluate = () => {
      setReducedMotion(motionMq.matches);
      const canRender3D =
        desktopMq.matches && !saveData && isWebGLAvailable();
      setUse3D(canRender3D);
    };

    evaluate();
    motionMq.addEventListener('change', evaluate);
    desktopMq.addEventListener('change', evaluate);
    return () => {
      motionMq.removeEventListener('change', evaluate);
      desktopMq.removeEventListener('change', evaluate);
    };
  }, []);

  useEffect(() => {
    if (!use3D || !mountRef.current) {
      setSceneReady(false);
      return;
    }

    const mountEl = mountRef.current;
    const ctrl = mountHeroThreeScene(mountEl, {
      initialPiece: activePiece,
      initialSwatch: activeSwatch,
      initialColorCombo: activeColorCombo,
      initialTheme: theme,
      reducedMotion,
      autoRotate: autoRotating && !isHovered,
      onContextLost: () => setUse3D(false),
    });

    controllerRef.current = ctrl;
    setSceneReady(true);

    return () => {
      controllerRef.current = null;
      ctrl.dispose();
    };
    // Initialized once per WebGL context lifecycle; updates pushed via controller methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use3D]);

  useEffect(() => {
    controllerRef.current?.setFurniturePiece(activePiece);
  }, [activePiece]);

  useEffect(() => {
    controllerRef.current?.setFabricSwatch(activeSwatch);
  }, [activeSwatch]);

  useEffect(() => {
    controllerRef.current?.setColorCombo(activeColorCombo);
  }, [activeColorCombo]);

  useEffect(() => {
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    controllerRef.current?.setAutoRotate(autoRotating && !isHovered);
  }, [autoRotating, isHovered]);

  useEffect(() => {
    controllerRef.current?.setThemeMode(theme);
  }, [theme]);

  // Smooth automatic changing & rotating cycle through 3D models, weaves & color combinations
  useEffect(() => {
    if (!autoRotating || isHovered || reducedMotion) return;

    const timer = window.setInterval(() => {
      sequenceIndexRef.current =
        (sequenceIndexRef.current + 1) % AUTO_SEQUENCE.length;
      const next = AUTO_SEQUENCE[sequenceIndexRef.current];
      setActivePiece(next.piece);
      setActiveSwatch(next.swatch);
      setActiveColorCombo(next.combo);
    }, 4800);

    return () => window.clearInterval(timer);
  }, [autoRotating, isHovered, reducedMotion]);

  useEffect(() => {
    if (!use3D) return;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const el = stageRef.current;
        if (!el || !controllerRef.current) return;
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const raw = (vh * 0.25 - rect.top) / Math.max(rect.height + vh * 0.35, 1);
        controllerRef.current.setScrollProgress(Math.min(Math.max(raw, 0), 1));
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [use3D]);

  const currentPreset =
    HERO_FABRIC_PRESETS.find((p) => p.id === activeSwatch) ??
    HERO_FABRIC_PRESETS[0];
  const currentCombo =
    HERO_COLOR_COMBINATIONS.find((c) => c.id === activeColorCombo) ??
    HERO_COLOR_COMBINATIONS[0];
  const currentPiece =
    HERO_FURNITURE_OPTIONS.find((p) => p.id === activePiece) ??
    HERO_FURNITURE_OPTIONS[0];
  const fallback =
    activeSwatch === 'boucle' || activePiece === 'curtains' || activePiece === 'bolts'
      ? PIECE_DEFAULT_IMAGES[activePiece]
      : SWATCH_OVERRIDE_IMAGES[activeSwatch] ?? PIECE_DEFAULT_IMAGES[activePiece];

  const handleSelectPiece = (pieceId: HeroFurniturePieceId) => {
    setAutoRotating(false);
    setActivePiece(pieceId);
  };

  const handleSelectSwatch = (swatchId: HeroFabricSwatchId) => {
    setAutoRotating(false);
    setActiveSwatch(swatchId);
  };

  const handleSelectCombo = (comboId: HeroColorComboId) => {
    setAutoRotating(false);
    setActiveColorCombo(comboId);
  };

  return (
    <div
      ref={stageRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="w-full flex flex-col"
    >
      {/* Main 3D / Photorealistic Studio Render Stage Frame */}
      <div className="relative w-full aspect-[4/3.6] sm:aspect-[16/11] lg:aspect-[16/11.5] border border-[#D6D6D3] bg-[#F6F5F2] overflow-hidden">
        <img
          src={fallback.src}
          alt={fallback.alt}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-contain p-4 sm:p-8 cutout-shadow-object transition-opacity duration-700 ${
            use3D && sceneReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        />

        {use3D && (
          <div
            ref={mountRef}
            aria-label={`Interactive rotating 3D ${currentPiece.label} in ${currentCombo.label} ${currentPreset.label}`}
            className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Solid Architectural Corner Plates */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[#525252]">
          <span className="bg-[#FFFFFF] border border-[#D6D6D3] px-2.5 py-1 inline-flex items-center gap-1.5">
            {autoRotating && !reducedMotion && (
              <RotateCw className="w-3 h-3 animate-spin" style={{ animationDuration: '6s' }} />
            )}
            <span>
              {use3D && sceneReady
                ? `360° 3D · ${currentPiece.label.toUpperCase()} · ${currentCombo.label.toUpperCase()}`
                : `3D RENDER · ${currentPiece.label.toUpperCase()}`}
            </span>
          </span>

          <div className="pointer-events-auto flex items-center gap-2">
            {use3D && sceneReady && (
              <span className="pointer-events-none hidden sm:inline-flex items-center gap-1.5 bg-[#FFFFFF] border border-[#D6D6D3] px-2.5 py-1">
                <MoveHorizontal className="w-3 h-3" />
                <span>DRAG TO INSPECT</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setAutoRotating((prev) => !prev)}
              aria-pressed={autoRotating}
              className="inline-flex items-center gap-1.5 bg-[#FFFFFF] hover:bg-[#111111] hover:text-[#FFFFFF] border border-[#D6D6D3] hover:border-[#111111] px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              {autoRotating ? (
                <>
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  <span>Auto-Rotate</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Row 1: Silhouette Switcher (Sofa / Curtains / Lounge Chair / Accent Chair / Cushions & Bolts) */}
      <div className="border-x border-b border-[#D6D6D3] bg-[#F6F5F2] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#66635E] mr-2">
            3D Form:
          </span>
          {HERO_FURNITURE_OPTIONS.map((piece) => {
            const active = piece.id === activePiece;
            return (
              <button
                key={piece.id}
                type="button"
                onClick={() => handleSelectPiece(piece.id)}
                aria-pressed={active}
                className={`px-3 py-1 text-[10.5px] font-mono uppercase tracking-[0.08em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                {piece.label}
              </button>
            );
          })}
        </div>
        <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.12em] text-[#66635E]">
          {currentPiece.caption}
        </span>
      </div>

      {/* Row 2: Two-Tone Color Combinations Bar (10 Curated Pairings) */}
      <div className="border-x border-b border-[#D6D6D3] bg-[#FFFFFF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#66635E] mr-2">
            Color Pairing:
          </span>
          {HERO_COLOR_COMBINATIONS.map((combo) => {
            const active = combo.id === activeColorCombo;
            return (
              <button
                key={combo.id}
                type="button"
                onClick={() => handleSelectCombo(combo.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-[10.5px] font-mono uppercase tracking-[0.06em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                <span className="inline-flex shrink-0 border border-black/25" aria-hidden="true">
                  <span
                    className="w-2.5 h-3"
                    style={{ backgroundColor: combo.primaryHex }}
                  />
                  <span
                    className="w-2 h-3"
                    style={{ backgroundColor: combo.cushionHex }}
                  />
                </span>
                <span>{combo.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Weave Texture Selector Bar (6 Materials) */}
      <div className="border-x border-b border-[#D6D6D3] bg-[#F6F5F2] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#66635E] mr-2">
            Weave:
          </span>
          {HERO_FABRIC_PRESETS.map((preset) => {
            const active = preset.id === activeSwatch;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectSwatch(preset.id)}
                aria-pressed={active}
                className={`px-3 py-1 text-[10.5px] font-mono uppercase tracking-[0.08em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
          <span className="hidden xl:inline">{currentPreset.spec}</span>
          {onBrowseMaterial && (
            <button
              type="button"
              onClick={() => onBrowseMaterial({ material: activeSwatch })}
              className="inline-flex items-center gap-1 text-[#111111] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Browse {currentPreset.label}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
