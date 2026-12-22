import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { DEFAULT_HERO_CONFIG } from '../../lib/firestoreService';
import { formatINR } from '../../data/fabrics';
import { MEDIA_ASSETS, type Fabric, type HeroConfig } from '../../types';

interface StaffHeroPanelProps {
  heroConfig: HeroConfig;
  fabrics: Fabric[];
  canEdit: boolean;
  onSave: (next: Omit<HeroConfig, 'updatedAt'>) => Promise<void>;
  onFlash: (msg: string) => void;
}

const STUDIO_HERO_PRESETS: { key: keyof typeof MEDIA_ASSETS; label: string }[] = [
  { key: 'render3dLuxurySofa', label: '3D Luxury Bouclé Sofa' },
  { key: 'render3dAccentChair', label: '3D Suede Wingback Chair' },
  { key: 'render3dUpholsteredBed', label: '3D Upholstered Bed' },
  { key: 'render3dCurtainsSheer', label: '3D Curtains & Sheers' },
  { key: 'render3dFabricRolls', label: '3D Fabric Rolls' },
  { key: 'render3dCushionsSwatches', label: '3D Cushions & Swatches' },
  { key: 'heroArchitecturalChair', label: 'Sculptural Chair & Linen' },
  { key: 'swatchConsultPhoto', label: 'Swatch Table' },
];

function stripUpdatedAt(cfg: HeroConfig): Omit<HeroConfig, 'updatedAt'> {
  return {
    eyebrow: cfg.eyebrow,
    headline: cfg.headline,
    subheadline: cfg.subheadline,
    primaryCtaLabel: cfg.primaryCtaLabel,
    secondaryCtaLabel: cfg.secondaryCtaLabel,
    featuredLabel: cfg.featuredLabel,
    featuredFabricId: cfg.featuredFabricId,
    featuredCaption: cfg.featuredCaption,
    heroImageUrl: cfg.heroImageUrl,
  };
}

export function StaffHeroPanel({
  heroConfig,
  fabrics,
  canEdit,
  onSave,
  onFlash,
}: StaffHeroPanelProps) {
  const [draft, setDraft] = useState<Omit<HeroConfig, 'updatedAt'>>(() =>
    stripUpdatedAt(heroConfig)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(stripUpdatedAt(heroConfig));
  }, [heroConfig]);

  const selectedFabric = useMemo(() => {
    return (
      fabrics.find((f) => f.id === draft.featuredFabricId) ??
      fabrics[0] ??
      null
    );
  }, [fabrics, draft.featuredFabricId]);

  const isDirty = useMemo(() => {
    const base = stripUpdatedAt(heroConfig);
    return (
      draft.eyebrow !== base.eyebrow ||
      draft.headline !== base.headline ||
      draft.subheadline !== base.subheadline ||
      draft.primaryCtaLabel !== base.primaryCtaLabel ||
      draft.secondaryCtaLabel !== base.secondaryCtaLabel ||
      draft.featuredLabel !== base.featuredLabel ||
      draft.featuredFabricId !== base.featuredFabricId ||
      draft.featuredCaption !== base.featuredCaption ||
      draft.heroImageUrl !== base.heroImageUrl
    );
  }, [draft, heroConfig]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || saving) return;
    setSaving(true);
    try {
      await onSave(draft);
      onFlash('Saved homepage hero & editorial configuration.');
    } catch {
      onFlash('Could not save hero configuration. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!canEdit) return;
    setDraft(stripUpdatedAt(DEFAULT_HERO_CONFIG));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D6D6D3] pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6E6B]">
            Homepage Editorial Control
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[#111111] mt-1">
            Hero &amp; Featured Cloth
          </h2>
          <p className="text-xs text-[#555555] mt-1">
            Configure the above-the-fold asymmetric headline, CTAs, showcase photograph, and live featured textile card.
          </p>
        </div>
        {heroConfig.updatedAt && (
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6E6B]">
            Last updated: {new Date(heroConfig.updatedAt).toLocaleString('en-IN')}
          </p>
        )}
      </div>

      {!canEdit && (
        <div className="border border-[#D6D6D3] bg-[#F6F5F2] px-4 py-3 text-xs text-[#555555]">
          You have view-only access to catalogue and editorial settings. Ask an administrator to grant catalogue editing permission to modify the homepage hero.
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 border border-[#D6D6D3] bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Eyebrow Tagline
              </label>
              <input
                type="text"
                maxLength={120}
                disabled={!canEdit}
                value={draft.eyebrow}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, eyebrow: e.target.value }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Display Headline
              </label>
              <input
                type="text"
                maxLength={140}
                disabled={!canEdit}
                value={draft.headline}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, headline: e.target.value }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-sm font-semibold uppercase tracking-tight text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Editorial Subheadline
              </label>
              <textarea
                rows={3}
                maxLength={320}
                disabled={!canEdit}
                value={draft.subheadline}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, subheadline: e.target.value }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] leading-relaxed focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Primary CTA Label
              </label>
              <input
                type="text"
                maxLength={60}
                disabled={!canEdit}
                value={draft.primaryCtaLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    primaryCtaLabel: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Secondary CTA Label
              </label>
              <input
                type="text"
                maxLength={60}
                disabled={!canEdit}
                value={draft.secondaryCtaLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    secondaryCtaLabel: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>
          </div>

          <div className="border-t border-[#EAEAEA] pt-5 grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Featured Card Header
              </label>
              <input
                type="text"
                maxLength={80}
                disabled={!canEdit}
                value={draft.featuredLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featuredLabel: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Featured Catalogue Cloth
              </label>
              <select
                disabled={!canEdit}
                value={draft.featuredFabricId}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featuredFabricId: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              >
                {fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.sku}) — {formatINR(f.pricePerMetre)}/m
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Featured Cloth Caption
              </label>
              <input
                type="text"
                maxLength={220}
                disabled={!canEdit}
                value={draft.featuredCaption}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featuredCaption: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>
          </div>

          <div className="border-t border-[#EAEAEA] pt-5 space-y-3">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Hero Showcase Photograph URL
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={draft.heroImageUrl}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    heroImageUrl: e.target.value,
                  }))
                }
                className="w-full border border-[#D6D6D3] bg-white px-3 py-2 font-mono text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-2">
                Studio Photography Presets
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STUDIO_HERO_PRESETS.map((preset) => {
                  const url = MEDIA_ASSETS[preset.key];
                  const active = draft.heroImageUrl === url;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, heroImageUrl: url }))
                      }
                      className={`group text-left border transition-colors ${
                        active
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#D6D6D3] bg-[#F6F5F2] text-[#111111] hover:border-[#111111]'
                      } disabled:opacity-60`}
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAEAEA]">
                        <img
                          src={url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <p className="px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] truncate">
                        {preset.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-4">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 border border-[#D6D6D3] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#555555] hover:border-[#111111] hover:text-[#111111] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Load Studio Default</span>
              </button>

              <button
                type="submit"
                disabled={saving || !isDirty}
                className="inline-flex items-center gap-2 bg-[#111111] text-white px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] hover:bg-[#333333] disabled:opacity-45 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving…' : 'Publish Hero Changes'}</span>
              </button>
            </div>
          )}
        </form>

        {/* Live Editorial Preview */}
        <div className="lg:col-span-5 border border-[#D6D6D3] bg-[#F6F5F2] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D6D6D3] pb-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6E6B]">
              Live Editorial Preview
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#111111]">
              {isDirty ? 'Unsaved draft' : 'Live on homepage'}
            </span>
          </div>

          <div className="bg-white border border-[#D6D6D3] p-5 space-y-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#A7957E]">
              {draft.eyebrow || 'ALFY HOMES'}
            </p>
            <h3 className="font-display text-2xl font-bold uppercase tracking-tight leading-[0.95] text-[#111111]">
              {draft.headline || 'BEAUTY BEGINS WITH FABRIC.'}
            </h3>
            <p className="font-editorial-serif italic text-sm text-[#4F4F4D] leading-relaxed">
              {draft.subheadline}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="bg-[#111111] text-white px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em]">
                {draft.primaryCtaLabel || 'EXPLORE COLLECTIONS'}
              </span>
              <span className="border border-[#111111] text-[#111111] px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em]">
                {draft.secondaryCtaLabel || 'DISCOVER YOUR FABRIC'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-7 border border-[#D6D6D3] bg-[#EAEAEA] aspect-[4/5] overflow-hidden">
              <img
                src={draft.heroImageUrl || MEDIA_ASSETS.heroPhoto}
                alt="Hero preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="col-span-5 border border-[#D6D6D3] bg-white p-3 flex flex-col justify-between">
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-[#A7957E]">
                  {draft.featuredLabel}
                </p>
                <p className="font-display text-xs font-bold uppercase text-[#111111] mt-1.5 leading-snug">
                  {selectedFabric?.name ?? 'Catalogue Cloth'}
                </p>
                {selectedFabric && (
                  <p className="font-mono text-[10px] text-[#6E6E6B] mt-1">
                    {formatINR(selectedFabric.pricePerMetre)}/m · {selectedFabric.widthCm} cm
                  </p>
                )}
              </div>
              <p className="text-[11px] text-[#555555] leading-relaxed border-t border-[#EAEAEA] pt-2 mt-3">
                {draft.featuredCaption}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
