import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, ImagePlus, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_COVER_OBJECTS,
  DEFAULT_HERO_CONFIG,
} from '../../lib/firestoreService';
import {
  deleteStorefrontImage,
  uploadStorefrontImage,
} from '../../lib/imageUpload';
import {
  DEFAULT_LINING_CONFIG,
  sanitizeLiningConfig,
} from '../../lib/lining';
import { MATERIAL_LABELS, formatINR } from '../../data/fabrics';
import type {
  CoverObjectItem,
  Fabric,
  HeroConfig,
  HeroEditorialImages,
  LiningConfig,
} from '../../types';
import { FabricSwatch } from '../FabricSwatch';

interface StaffHeroPanelProps {
  heroConfig: HeroConfig;
  fabrics: Fabric[];
  canEdit: boolean;
  onSave: (next: Omit<HeroConfig, 'updatedAt'>) => Promise<void>;
  onFlash: (msg: string) => void;
}

const HERO_SLIDE_LABELS = [
  '01 · Taupe Bouclé Sofa',
  '02 · Emerald Velvet Sofa',
  '03 · Ivory Linen Sofa',
  '04 · Cognac Suede Sofa',
  '05 · Indigo Chenille Sofa',
] as const;

const EDITORIAL_SLOTS: {
  key: keyof HeroEditorialImages;
  label: string;
  hint: string;
}[] = [
  { key: 'curtains', label: '01 · Curtains', hint: 'Editorial room card' },
  { key: 'sheers', label: '02 · Sheers', hint: 'Editorial room card' },
  { key: 'upholstery', label: '03 · Upholstery', hint: 'Editorial room card' },
  {
    key: 'light-upholstery',
    label: '04 · Light Upholstery',
    hint: 'Editorial room card',
  },
];

const MAX_HERO_PAYLOAD_BYTES = 850_000;

function stripUpdatedAt(cfg: HeroConfig): Omit<HeroConfig, 'updatedAt'> {
  const defaultSlides = DEFAULT_HERO_CONFIG.heroSlideImages ?? [];
  const defaultEditorial = DEFAULT_HERO_CONFIG.editorialImages ?? {};
  const slides = defaultSlides.map((def, idx) => {
    const val = cfg.heroSlideImages?.[idx]?.trim();
    if (val) return val;
    if (idx === 0 && cfg.heroImageUrl?.trim()) return cfg.heroImageUrl.trim();
    return def;
  });
  const editorial: HeroEditorialImages = {
    curtains: cfg.editorialImages?.curtains?.trim() || defaultEditorial.curtains || '',
    sheers: cfg.editorialImages?.sheers?.trim() || defaultEditorial.sheers || '',
    upholstery: cfg.editorialImages?.upholstery?.trim() || defaultEditorial.upholstery || '',
    'light-upholstery':
      cfg.editorialImages?.['light-upholstery']?.trim() ||
      defaultEditorial['light-upholstery'] ||
      '',
  };
  return {
    eyebrow: cfg.eyebrow,
    headline: cfg.headline,
    subheadline: cfg.subheadline,
    primaryCtaLabel: cfg.primaryCtaLabel,
    secondaryCtaLabel: cfg.secondaryCtaLabel,
    featuredLabel: cfg.featuredLabel,
    featuredFabricId: cfg.featuredFabricId,
    featuredCaption: cfg.featuredCaption,
    heroImageUrl: slides[0] || cfg.heroImageUrl,
    heroSlideImages: slides,
    editorialImages: editorial,
    coverObjects:
      cfg.coverObjects !== undefined
        ? cfg.coverObjects.map((item) => ({ ...item }))
        : DEFAULT_COVER_OBJECTS.map((item) => ({ ...item })),
    wideCurtainMultiplier:
      typeof cfg.wideCurtainMultiplier === 'number' &&
      Number.isFinite(cfg.wideCurtainMultiplier)
        ? cfg.wideCurtainMultiplier
        : 2.7,
    liningConfig: sanitizeLiningConfig(cfg.liningConfig ?? DEFAULT_LINING_CONFIG),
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
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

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
    return JSON.stringify(draft) !== JSON.stringify(base);
  }, [draft, heroConfig]);

  const estimatedBytes = useMemo(() => JSON.stringify(draft).length, [draft]);
  const isOverBudget = estimatedBytes > MAX_HERO_PAYLOAD_BYTES;

  const updateSlideImage = (idx: number, url: string) => {
    setDraft((prev) => {
      const nextSlides = [...(prev.heroSlideImages ?? DEFAULT_HERO_CONFIG.heroSlideImages ?? [])];
      nextSlides[idx] = url;
      return {
        ...prev,
        heroImageUrl: idx === 0 ? url : prev.heroImageUrl,
        heroSlideImages: nextSlides,
      };
    });
  };

  const updateEditorialImage = (key: keyof HeroEditorialImages, url: string) => {
    setDraft((prev) => ({
      ...prev,
      editorialImages: {
        ...(prev.editorialImages ?? {}),
        [key]: url,
      },
    }));
  };

  const [inlineFallbackNotice, setInlineFallbackNotice] = useState(false);

  const cloudHostedCount = useMemo(() => {
    let count = 0;
    for (const s of draft.heroSlideImages ?? []) {
      if (s.includes('firebasestorage.googleapis.com')) count += 1;
    }
    for (const v of Object.values(draft.editorialImages ?? {})) {
      if (v && v.includes('firebasestorage.googleapis.com')) count += 1;
    }
    for (const c of draft.coverObjects ?? []) {
      if (c.storagePath || c.imageUrl.includes('firebasestorage.googleapis.com')) {
        count += 1;
      }
    }
    return count;
  }, [draft]);

  const handleUploadSlide = async (idx: number, file: File | undefined) => {
    if (!file || !canEdit) return;
    const slotKey = `slide-${idx}`;
    setUploadingSlot(slotKey);
    try {
      const result = await uploadStorefrontImage(file, {
        folder: 'hero',
        preserveAlpha: true,
        maxCloudDim: 1600,
        fallbackMaxDim: 840,
        fallbackMaxChars: 85_000,
      });
      updateSlideImage(idx, result.url);
      if (result.source === 'storage') {
        onFlash(
          `Uploaded sharp ${result.width}×${result.height}px image to Cloud Storage for slide ${idx + 1}. Click Publish to save live.`
        );
      } else {
        setInlineFallbackNotice(true);
        onFlash(
          `Saved compressed inline image for slide ${idx + 1} (Cloud Storage rules not enabled yet). Click Publish to save live.`
        );
      }
    } catch (err) {
      onFlash(
        err instanceof Error
          ? err.message
          : 'Could not process image. Please try a smaller PNG, WebP, or JPG.'
      );
    } finally {
      setUploadingSlot(null);
      const input = fileInputRefs.current[slotKey];
      if (input) input.value = '';
    }
  };

  const updateCoverObject = (
    idx: number,
    patch: Partial<CoverObjectItem>
  ) => {
    setDraft((prev) => {
      const list = [...(prev.coverObjects ?? DEFAULT_COVER_OBJECTS)];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, coverObjects: list };
    });
  };

  const handleDeleteCoverObject = (idx: number) => {
    if (!canEdit) return;
    const list = draft.coverObjects ?? DEFAULT_COVER_OBJECTS;
    const removed = list[idx];
    if (removed?.storagePath) {
      void deleteStorefrontImage(removed.storagePath);
    }
    setDraft((prev) => {
      const nextList = [...(prev.coverObjects ?? DEFAULT_COVER_OBJECTS)];
      nextList.splice(idx, 1);
      return { ...prev, coverObjects: nextList };
    });
  };

  const handleAddCoverObject = () => {
    if (!canEdit) return;
    setDraft((prev) => {
      const list = [...(prev.coverObjects ?? DEFAULT_COVER_OBJECTS)];
      if (list.length >= 12) return prev;
      const num = list.length + 1;
      list.push({
        id: `cover-${Date.now()}`,
        label: `Cover Item ${num}`,
        craft: '',
        title: `New Cover Image ${num}`,
        subtitle: '',
        imageUrl: '',
      });
      return { ...prev, coverObjects: list };
    });
  };

  const handleResetCoverObjects = () => {
    if (!canEdit) return;
    setDraft((prev) => ({
      ...prev,
      coverObjects: DEFAULT_COVER_OBJECTS.map((item) => ({ ...item })),
    }));
  };

  const handleUploadCoverImage = async (idx: number, file: File | undefined) => {
    if (!file || !canEdit) return;
    const slotKey = `cover-${idx}`;
    setUploadingSlot(slotKey);
    try {
      const prevItem = (draft.coverObjects ?? DEFAULT_COVER_OBJECTS)[idx];
      const result = await uploadStorefrontImage(file, {
        folder: 'cover',
        preserveAlpha: true,
        maxCloudDim: 1600,
        fallbackMaxDim: 820,
        fallbackMaxChars: 80_000,
      });
      if (prevItem?.storagePath && prevItem.storagePath !== result.storagePath) {
        void deleteStorefrontImage(prevItem.storagePath);
      }
      updateCoverObject(idx, {
        imageUrl: result.url,
        fallbackSrc: undefined,
        storagePath: result.storagePath,
      });
      if (result.source === 'storage') {
        onFlash(
          `Uploaded sharp ${result.width}×${result.height}px cover image ${idx + 1} to Cloud Storage. Click Publish Homepage to save live.`
        );
      } else {
        setInlineFallbackNotice(true);
        onFlash(
          `Saved compressed inline cover image ${idx + 1} (Cloud Storage rules not enabled yet). Click Publish Homepage to save live.`
        );
      }
    } catch (err) {
      onFlash(
        err instanceof Error
          ? err.message
          : 'Could not process image. Please try a smaller PNG, WebP, or JPG.'
      );
    } finally {
      setUploadingSlot(null);
      const input = fileInputRefs.current[slotKey];
      if (input) input.value = '';
    }
  };

  const handleUploadEditorial = async (
    key: keyof HeroEditorialImages,
    label: string,
    file: File | undefined
  ) => {
    if (!file || !canEdit) return;
    const slotKey = `ed-${key}`;
    setUploadingSlot(slotKey);
    try {
      const result = await uploadStorefrontImage(file, {
        folder: 'editorial',
        preserveAlpha: false,
        maxCloudDim: 1440,
        fallbackMaxDim: 780,
        fallbackMaxChars: 80_000,
      });
      updateEditorialImage(key, result.url);
      if (result.source === 'storage') {
        onFlash(
          `Uploaded sharp ${result.width}×${result.height}px image to Cloud Storage for ${label}. Click Publish to save live.`
        );
      } else {
        setInlineFallbackNotice(true);
        onFlash(
          `Saved compressed inline image for ${label} (Cloud Storage rules not enabled yet). Click Publish to save live.`
        );
      }
    } catch (err) {
      onFlash(
        err instanceof Error
          ? err.message
          : 'Could not process image. Please try a smaller JPG, PNG, or WebP.'
      );
    } finally {
      setUploadingSlot(null);
      const input = fileInputRefs.current[slotKey];
      if (input) input.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || saving) return;
    if (isOverBudget) {
      onFlash(
        'Combined uploaded images are too large for live sync. Use external HTTPS image URLs or smaller files.'
      );
      return;
    }
    setSaving(true);
    try {
      await onSave(draft);
      onFlash('Saved live homepage copy & editorial hero images.');
    } catch {
      onFlash('Could not save storefront configuration. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!canEdit) return;
    setDraft(stripUpdatedAt(DEFAULT_HERO_CONFIG));
  };

  const selectedVariant = selectedFabric?.variants[0];
  const defaultSlides = DEFAULT_HERO_CONFIG.heroSlideImages ?? [];
  const defaultEditorial = DEFAULT_HERO_CONFIG.editorialImages ?? {};
  const slides = draft.heroSlideImages ?? defaultSlides;
  const coverItems = draft.coverObjects ?? DEFAULT_COVER_OBJECTS;
  const previewHeroImg = slides[0] || DEFAULT_HERO_CONFIG.heroImageUrl;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAEAEA] pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6E6B]">
            Live Storefront Control
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#111111] mt-1">
            Homepage Copy, Editorial Images &amp; Featured Cloth
          </h2>
          <p className="text-xs text-[#555555] mt-1">
            Edit opening cover page images (add, replace, edit captions, or delete), live homepage copy, the 5 rotating hero showcase slides, and the 4 editorial room cards.
          </p>
        </div>
        {heroConfig.updatedAt && (
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6E6B]">
            Last updated: {new Date(heroConfig.updatedAt).toLocaleString('en-IN')}
          </p>
        )}
      </div>

      {!canEdit && (
        <div className="border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3 text-xs text-[#555555]">
          View-only storefront mode. Ask an administrator to grant catalogue editing permission to modify homepage copy or images.
        </div>
      )}

      {/* Storefront Storage Meter (Cloud Storage vs Inline Fallback Budget) */}
      <div className="border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-mono uppercase tracking-[0.12em] text-[#2B2B2B]">
            Config size: {Math.round(estimatedBytes / 1024)} KB / 850 KB
            {cloudHostedCount > 0 ? ` · ${cloudHostedCount} in Cloud Storage` : ''}
          </span>
          <span className="text-[#555555]">
            Uploads save at up to 1600px in Cloud Storage
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#E5E2DC] overflow-hidden">
          <div
            className={`h-full transition-transform duration-300 origin-left ${
              isOverBudget ? 'bg-[#7A1F32]' : 'bg-[#B08D57]'
            }`}
            style={{
              transform: `scaleX(${Math.min(1, estimatedBytes / MAX_HERO_PAYLOAD_BYTES)})`,
            }}
          />
        </div>
        {inlineFallbackNotice && (
          <p className="text-[11px] text-[#5C5852]">
            Cloud Storage isn&apos;t accepting uploads yet, so the last photo was compressed inline to keep publishing working. Enable Firebase Storage rules for full-resolution cloud hosting.
          </p>
        )}
      </div>

      {isOverBudget && (
        <div className="border border-[#D8B4BC] bg-[#F7ECEE] px-4 py-3 text-xs text-[#7A1F32]">
          Uploaded inline images exceed the live storage limit ({Math.round(estimatedBytes / 1024)} KB / 850 KB). Replace one or more uploads with Cloud Storage or HTTPS image URLs before publishing.
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 border border-[#EAEAEA] bg-white p-5 sm:p-6 space-y-6"
        >
          {/* Copy Controls */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Top Bar Tagline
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
                Hero Subheadline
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
                Browse Button Label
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
                Finder Button Label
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

          {/* Opening Cover Page Images (Edit, Add & Delete) */}
          <div className="border-t border-[#EAEAEA] pt-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] font-semibold flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5 text-[#7A1F32]" />
                  <span>Opening Cover Page Images ({coverItems.length})</span>
                </h3>
                <p className="text-[11px] text-[#6E6E6B] mt-0.5">
                  Edit captions, upload or replace cutout images, add new items, or delete any image from the opening welcome screen.
                </p>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetCoverObjects}
                    className="text-[10px] font-mono text-[#6E6E6B] hover:text-[#111111] underline cursor-pointer"
                  >
                    Reset cover
                  </button>
                  {coverItems.length < 12 && (
                    <button
                      type="button"
                      onClick={handleAddCoverObject}
                      className="inline-flex items-center gap-1 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.08em] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add image</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {coverItems.length === 0 ? (
              <div className="border border-dashed border-[#D6D6D3] bg-[#FAFAFA] px-4 py-5 text-center text-xs text-[#6E6E6B]">
                No opening cover images. Only the logo, tagline, and Enter button will display until you add an image or reset.
              </div>
            ) : (
              <div className="space-y-3">
                {coverItems.map((item, idx) => {
                  const slotKey = `cover-${idx}`;
                  const previewSrc = item.imageUrl || item.fallbackSrc || '';
                  return (
                    <div
                      key={item.id}
                      className="p-3 border border-[#EAEAEA] bg-[#FAFAFA] space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-24 h-20 shrink-0 border border-[#D6D6D3] bg-[#F7F2EA] flex items-center justify-center overflow-hidden p-1">
                          {previewSrc ? (
                            <img
                              src={previewSrc}
                              alt={item.label || `Cover item ${idx + 1}`}
                              onError={(e) => {
                                if (
                                  item.fallbackSrc &&
                                  e.currentTarget.src !== item.fallbackSrc
                                ) {
                                  e.currentTarget.src = item.fallbackSrc;
                                }
                              }}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-[9px] font-mono text-[#888888] text-center">
                              No image
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111]">
                              {String(idx + 1).padStart(2, '0')} · {item.label || 'Cover Item'}
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCoverObject(idx)}
                                aria-label={`Delete ${item.label || `cover item ${idx + 1}`}`}
                                className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.06em] text-[#7A1F32] hover:text-[#521320] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              disabled={!canEdit}
                              aria-label={`Image URL for cover item ${idx + 1}`}
                              value={
                                item.imageUrl.startsWith('data:')
                                  ? ''
                                  : item.imageUrl
                              }
                              placeholder={
                                item.imageUrl.startsWith('data:')
                                  ? 'Uploaded custom image (paste URL to replace)'
                                  : 'Paste image URL or upload →'
                              }
                              onChange={(e) =>
                                updateCoverObject(idx, {
                                  imageUrl: e.target.value,
                                  fallbackSrc: undefined,
                                })
                              }
                              className="flex-1 min-w-0 border border-[#D6D6D3] bg-white px-2.5 py-1.5 text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                            />
                            {canEdit && (
                              <>
                                <input
                                  ref={(el) => {
                                    fileInputRefs.current[slotKey] = el;
                                  }}
                                  type="file"
                                  accept="image/png,image/webp,image/jpeg"
                                  className="hidden"
                                  onChange={(e) =>
                                    void handleUploadCoverImage(
                                      idx,
                                      e.target.files?.[0]
                                    )
                                  }
                                />
                                <button
                                  type="button"
                                  disabled={uploadingSlot === slotKey}
                                  onClick={() =>
                                    fileInputRefs.current[slotKey]?.click()
                                  }
                                  className="inline-flex items-center gap-1 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.1em] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>
                                    {uploadingSlot === slotKey
                                      ? 'Saving…'
                                      : 'Upload'}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={80}
                          value={item.title}
                          placeholder="Title (e.g. Tailored Curtains & Sheers)"
                          aria-label={`Title for cover item ${idx + 1}`}
                          onChange={(e) =>
                            updateCoverObject(idx, {
                              title: e.target.value,
                              label: e.target.value || item.label,
                            })
                          }
                          className="border border-[#D6D6D3] bg-white px-2.5 py-1.5 text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={100}
                          value={item.craft}
                          placeholder="Eyebrow craft note"
                          aria-label={`Craft note for cover item ${idx + 1}`}
                          onChange={(e) =>
                            updateCoverObject(idx, { craft: e.target.value })
                          }
                          className="border border-[#D6D6D3] bg-white px-2.5 py-1.5 text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={160}
                          value={item.subtitle}
                          placeholder="Short subtitle"
                          aria-label={`Subtitle for cover item ${idx + 1}`}
                          onChange={(e) =>
                            updateCoverObject(idx, { subtitle: e.target.value })
                          }
                          className="sm:col-span-2 border border-[#D6D6D3] bg-white px-2.5 py-1.5 text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hero Showcase Images (5 Rotating Cutouts) */}
          <div className="border-t border-[#EAEAEA] pt-5 space-y-3.5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] font-semibold flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5 text-[#7A1F32]" />
                <span>Editorial Hero Showcase Images (5 Slides)</span>
              </h3>
              <p className="text-[11px] text-[#6E6E6B] mt-0.5">
                Upload a transparent PNG/WebP or paste an HTTPS image URL for each rotating sofa slide.
              </p>
            </div>
            <div className="space-y-2.5">
              {HERO_SLIDE_LABELS.map((label, idx) => {
                const slotKey = `slide-${idx}`;
                const value = slides[idx] ?? defaultSlides[idx] ?? '';
                const defaultUrl = defaultSlides[idx] ?? '';
                const isCustom = value !== defaultUrl;
                return (
                  <div
                    key={slotKey}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-2.5 border border-[#EAEAEA] bg-[#FAFAFA]"
                  >
                    <div className="w-20 h-14 shrink-0 border border-[#D6D6D3] bg-[#F7F2EA] flex items-center justify-center overflow-hidden">
                      {value ? (
                        <img
                          src={value}
                          alt={label}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-[9px] font-mono text-[#888888]">No image</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111]">
                          {label}
                        </span>
                        {isCustom && canEdit && (
                          <button
                            type="button"
                            onClick={() => updateSlideImage(idx, defaultUrl)}
                            className="text-[10px] font-mono text-[#6E6E6B] hover:text-[#111111] underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          aria-label={`Image URL for ${label}`}
                          value={value.startsWith('data:') ? '' : value}
                          placeholder={
                            value.startsWith('data:')
                              ? 'Uploaded custom image (paste URL to replace)'
                              : 'Paste image URL or upload →'
                          }
                          onChange={(e) =>
                            updateSlideImage(idx, e.target.value || defaultUrl)
                          }
                          className="flex-1 min-w-0 border border-[#D6D6D3] bg-white px-2.5 py-1.5 text-[11px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                        />
                        {canEdit && (
                          <>
                            <input
                              ref={(el) => {
                                fileInputRefs.current[slotKey] = el;
                              }}
                              type="file"
                              accept="image/png,image/webp,image/jpeg"
                              className="hidden"
                              onChange={(e) =>
                                void handleUploadSlide(idx, e.target.files?.[0])
                              }
                            />
                            <button
                              type="button"
                              disabled={uploadingSlot === slotKey}
                              onClick={() => fileInputRefs.current[slotKey]?.click()}
                              className="inline-flex items-center gap-1 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.1em] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              <Upload className="w-3 h-3" />
                              <span>
                                {uploadingSlot === slotKey ? 'Saving…' : 'Upload'}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Editorial Room Card Images (4 Cards) */}
          <div className="border-t border-[#EAEAEA] pt-5 space-y-3.5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] font-semibold flex items-center gap-1.5">
                <ImagePlus className="w-3.5 h-3.5 text-[#7A1F32]" />
                <span>Editorial Room Images (Browse by Use)</span>
              </h3>
              <p className="text-[11px] text-[#6E6E6B] mt-0.5">
                Replace photography for the 4 homepage category cards (Curtains, Sheers, Upholstery, Light Upholstery).
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {EDITORIAL_SLOTS.map((slot) => {
                const slotKey = `ed-${slot.key}`;
                const defaultUrl = defaultEditorial[slot.key] ?? '';
                const value = draft.editorialImages?.[slot.key] ?? defaultUrl;
                const isCustom = value !== defaultUrl;
                return (
                  <div
                    key={slotKey}
                    className="p-2.5 border border-[#EAEAEA] bg-[#FAFAFA] space-y-2"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden border border-[#D6D6D3] bg-[#F7F2EA]">
                      {value && (
                        <img
                          src={value}
                          alt={slot.label}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#111111]">
                        {slot.label}
                      </span>
                      {isCustom && canEdit && (
                        <button
                          type="button"
                          onClick={() => updateEditorialImage(slot.key, defaultUrl)}
                          className="text-[10px] font-mono text-[#6E6E6B] hover:text-[#111111] underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        disabled={!canEdit}
                        aria-label={`Image URL for ${slot.label}`}
                        value={value.startsWith('data:') ? '' : value}
                        placeholder={
                          value.startsWith('data:')
                            ? 'Uploaded custom photo'
                            : 'Image URL…'
                        }
                        onChange={(e) =>
                          updateEditorialImage(
                            slot.key,
                            e.target.value || defaultUrl
                          )
                        }
                        className="flex-1 min-w-0 border border-[#D6D6D3] bg-white px-2 py-1 text-[10.5px] text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2]"
                      />
                      {canEdit && (
                        <>
                          <input
                            ref={(el) => {
                              fileInputRefs.current[slotKey] = el;
                            }}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              void handleUploadEditorial(
                                slot.key,
                                slot.label,
                                e.target.files?.[0]
                              )
                            }
                          />
                          <button
                            type="button"
                            disabled={uploadingSlot === slotKey}
                            onClick={() => fileInputRefs.current[slotKey]?.click()}
                            className="inline-flex items-center gap-1 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white px-2 py-1 text-[9.5px] font-mono uppercase tracking-[0.08em] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploadingSlot === slotKey ? '…' : 'Upload'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#EAEAEA] pt-5 grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B] mb-1.5">
                Featured Bar Label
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
            <div className="sm:col-span-2 pt-3 border-t border-[#EAEAEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="wide-curtain-multiplier"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E6B]"
                >
                  Curtain Calculator · 110&quot; Wide Fabric Multiplier
                </label>
                <p className="text-[11px] text-[#555555] mt-0.5">
                  Used for 110-inch curtains: width × multiplier ÷ 39 × windows (default 2.7).
                </p>
              </div>
              <input
                id="wide-curtain-multiplier"
                type="number"
                min="1.5"
                max="4.5"
                step="0.05"
                disabled={!canEdit}
                value={draft.wideCurtainMultiplier ?? 2.7}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    wideCurtainMultiplier: Number.isFinite(val) ? val : 2.7,
                  }));
                }}
                className="w-28 border border-[#D6D6D3] bg-white px-3 py-2 text-xs font-mono tabular-nums text-[#111111] focus:outline-none focus:border-[#111111] disabled:bg-[#F6F5F2] disabled:text-[#6E6E6B]"
              />
            </div>

            {/* Curtain Lining Settings */}
            <div className="sm:col-span-2 pt-4 border-t border-[#EAEAEA] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] font-semibold">
                    Curtain Lining Settings
                  </h3>
                  <p className="text-[11px] text-[#555555] mt-0.5">
                    Lining is stitched directly to non-sheer curtain fabrics. Set rate per metre, lining width, stitching charge, and availability.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#111111] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={(draft.liningConfig ?? DEFAULT_LINING_CONFIG).available}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => {
                        const cur: LiningConfig = prev.liningConfig ?? DEFAULT_LINING_CONFIG;
                        return {
                          ...prev,
                          liningConfig: {
                            ...cur,
                            available: checked,
                          },
                        };
                      });
                    }}
                  />
                  <span>Lining available</span>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {(
                  [
                    { key: 'semi-blackout', label: 'Semi blackout' },
                    { key: 'blackout-100', label: '100% blackout' },
                  ] as const
                ).map(({ key, label }) => {
                  const currentLining = draft.liningConfig ?? DEFAULT_LINING_CONFIG;
                  const opt = currentLining[key];
                  const patchOption = (patch: Partial<typeof opt>) => {
                    setDraft((prev) => {
                      const cur: LiningConfig = prev.liningConfig ?? DEFAULT_LINING_CONFIG;
                      return {
                        ...prev,
                        liningConfig: {
                          ...cur,
                          [key]: {
                            ...cur[key],
                            ...patch,
                          },
                        },
                      };
                    });
                  };

                  return (
                    <div
                      key={key}
                      className="border border-[#EAEAEA] bg-[#FAFAFA] p-3 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EAEAEA]">
                        <span className="font-medium text-[#111111]">{label}</span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#555555] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={opt.enabled}
                            onChange={(e) => patchOption({ enabled: e.target.checked })}
                          />
                          <span>Enabled</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <label className="block">
                          <span className="block text-[10px] font-mono uppercase text-[#6E6E6B] mb-1">
                            ₹ / metre
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="10"
                            disabled={!canEdit}
                            aria-label={`${label} price per metre`}
                            value={opt.pricePerMetre}
                            onChange={(e) => {
                              const n = parseInt(e.target.value, 10);
                              patchOption({
                                pricePerMetre: Number.isFinite(n) && n >= 0 ? n : 0,
                              });
                            }}
                            className="w-full border border-[#D6D6D3] bg-white px-2 py-1.5 font-mono text-xs text-[#111111] disabled:bg-[#F6F5F2]"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-[10px] font-mono uppercase text-[#6E6E6B] mb-1">
                            Width (cm)
                          </span>
                          <input
                            type="number"
                            min="50"
                            max="400"
                            step="1"
                            disabled={!canEdit}
                            aria-label={`${label} width in cm`}
                            value={opt.widthCm}
                            onChange={(e) => {
                              const n = parseInt(e.target.value, 10);
                              patchOption({
                                widthCm:
                                  Number.isFinite(n) && n >= 50 && n <= 400
                                    ? n
                                    : 137,
                              });
                            }}
                            className="w-full border border-[#D6D6D3] bg-white px-2 py-1.5 font-mono text-xs text-[#111111] disabled:bg-[#F6F5F2]"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-[10px] font-mono uppercase text-[#6E6E6B] mb-1">
                            Stitching ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="10"
                            disabled={!canEdit}
                            aria-label={`${label} stitching charge`}
                            value={opt.stitchingCharge}
                            onChange={(e) => {
                              const n = parseInt(e.target.value, 10);
                              patchOption({
                                stitchingCharge: Number.isFinite(n) && n >= 0 ? n : 0,
                              });
                            }}
                            className="w-full border border-[#D6D6D3] bg-white px-2 py-1.5 font-mono text-xs text-[#111111] disabled:bg-[#F6F5F2]"
                          />
                        </label>
                      </div>
                    </div>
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
                className="inline-flex items-center gap-2 border border-[#D6D6D3] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#555555] hover:border-[#111111] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Defaults</span>
              </button>

              <button
                type="submit"
                disabled={saving || !isDirty || isOverBudget}
                className="inline-flex items-center gap-2 bg-[#111111] text-white px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] hover:bg-[#333333] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving…' : 'Publish Homepage'}</span>
              </button>
            </div>
          )}
        </form>

        {/* Live Storefront Preview (matches Ivory + Wine + Sage design) */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 border border-[#D9D1C4] bg-[#F7F2EA] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#B08D57]/45 pb-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5C5852]">
              Live Hero Preview
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#2B2B2B]">
              {isDirty ? 'Unsaved draft' : 'Live on site'}
            </span>
          </div>

          <div className="space-y-3">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5C5852]">
              {draft.eyebrow || 'ALFY HOMES'}
            </p>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight leading-[0.92] text-[#2B2B2B]">
              {draft.headline || 'DRESS THE ROOM YOU LIVE IN.'}
            </h3>
            {previewHeroImg && (
              <div className="aspect-[16/8.5] w-full flex items-center justify-center overflow-hidden">
                <img
                  src={previewHeroImg}
                  alt="Hero showcase slide 1 preview"
                  className="w-full h-full object-contain drop-shadow-[0_12px_18px_rgba(43,43,43,0.16)]"
                />
              </div>
            )}
            <p className="font-editorial-serif text-sm text-[#4A4742] leading-snug">
              {draft.subheadline}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="bg-[#7A1F32] text-[#F7F2EA] px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em]">
                {draft.secondaryCtaLabel || 'FIND FABRIC'}
              </span>
              <span className="border border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em]">
                BOOK CONSULTANCY
              </span>
              <span className="border border-[#D9D1C4] bg-[#FBF8F3] text-[#2B2B2B] px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em]">
                {draft.primaryCtaLabel || 'BROWSE FABRICS'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#D9D1C4]">
            {EDITORIAL_SLOTS.map((slot) => {
              const imgUrl = draft.editorialImages?.[slot.key] ?? defaultEditorial[slot.key];
              return (
                <div key={slot.key} className="space-y-1">
                  <div className="aspect-[4/3] w-full overflow-hidden border border-[#C6CEBC] bg-[#FBF8F3]">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={slot.label}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-[8.5px] font-mono uppercase text-[#5C5852] truncate">
                    {slot.label.replace(/^\d+\s*·\s*/, '')}
                  </p>
                </div>
              );
            })}
          </div>

          {selectedFabric && selectedVariant && (
            <div className="border border-[#C6CEBC] bg-[#DDE2D5] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 border border-[#2B2B2B]/15 shrink-0 overflow-hidden bg-[#FBF8F3]">
                  <FabricSwatch
                    hex={selectedVariant.hex}
                    accentHex={selectedVariant.accentHex}
                    weave={selectedFabric.weave}
                    opacity={selectedFabric.opacity}
                    view="flat"
                    photoUrl={selectedFabric.photoUrl}
                    className="w-full h-full"
                    label={selectedFabric.name}
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#52564B] truncate">
                    {draft.featuredLabel}
                  </p>
                  <p className="font-display text-xs font-bold uppercase text-[#2B2B2B] truncate">
                    {selectedFabric.name} · {MATERIAL_LABELS[selectedFabric.material]}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#2B2B2B] shrink-0">
                {formatINR(selectedFabric.pricePerMetre)}/m
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
