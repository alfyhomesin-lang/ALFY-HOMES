import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MATERIAL_LABELS } from '../../data/fabrics';
import {
  getFabricApplications,
  getFabricCategory,
  getFabricPattern,
  getFabricTechnique,
  isFabricAvailable,
} from '../../data/finderTaxonomy';
import {
  draftPlainDescription,
  resolveFabricGalleryPhotos,
} from '../../lib/fabricCopy';
import {
  saveFabricPhotoList,
  subscribeFabricPhotos,
} from '../../lib/firestoreService';
import { compressImageFileToDataUrl } from '../../lib/imageUpload';
import { isNonSheerCurtainFabric } from '../../lib/lining';
import {
  MAX_FABRIC_PHOTOS,
  type ColourFamily,
  type Fabric,
  type FabricOverride,
  type FabricPhoto,
  type FabricVariant,
  type FinderUsageId,
  type MaterialType,
  type OpacityLevel,
  type StaffMember,
  type TaxonomyConfig,
  type UseType,
  type WeavePattern,
} from '../../types';

interface StaffCatalogueModalProps {
  fabric: Fabric;
  taxonomy: TaxonomyConfig;
  currentStaff?: StaffMember | null;
  onClose: () => void;
  onSave: (fabricId: string, patch: Partial<FabricOverride>) => Promise<void>;
}

const COLOUR_FAMILIES: { value: ColourFamily; label: string }[] = [
  { value: 'ivory', label: 'Ivory / White' },
  { value: 'neutral', label: 'Sand / Beige' },
  { value: 'grey', label: 'Stone / Charcoal' },
  { value: 'blue', label: 'Blue / Slate' },
  { value: 'green', label: 'Sage / Olive' },
  { value: 'earth', label: 'Earth / Brown' },
  { value: 'rose', label: 'Rose / Terracotta' },
  { value: 'gold', label: 'Ochre / Gold' },
];

const WEAVE_OPTIONS: { value: WeavePattern; label: string }[] = [
  { value: 'linen-slub', label: 'Linen slub' },
  { value: 'velvet', label: 'Velvet pile' },
  { value: 'sheer-voile', label: 'Sheer voile' },
  { value: 'herringbone', label: 'Herringbone' },
  { value: 'boucle', label: 'Bouclé loop' },
  { value: 'twill', label: 'Twill rib' },
  { value: 'chenille', label: 'Chenille' },
  { value: 'basketweave', label: 'Basketweave' },
  { value: 'jacquard', label: 'Jacquard' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'check', label: 'Check' },
  { value: 'botanical', label: 'Botanical' },
  { value: 'ikat', label: 'Ikat' },
  { value: 'satin', label: 'Matte sateen' },
  { value: 'canvas', label: 'Canvas duck' },
];

const USAGE_LABELS: { id: FinderUsageId; label: string }[] = [
  { id: 'curtains', label: 'Curtains' },
  { id: 'sheers', label: 'Sheers' },
  { id: 'upholstery', label: 'Upholstery' },
  { id: 'light-upholstery', label: 'Light Upholstery' },
];

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#4A4640';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function StaffCatalogueModal({
  fabric,
  taxonomy,
  currentStaff,
  onClose,
  onSave,
}: StaffCatalogueModalProps) {
  const [name, setName] = useState(fabric.name);
  const [sku, setSku] = useState(fabric.sku);
  const [tagline, setTagline] = useState(fabric.tagline);
  const [description, setDescription] = useState(fabric.description);
  const [descriptionDraft, setDescriptionDraft] = useState(
    fabric.descriptionDraft ?? ''
  );
  const [descriptionApproved, setDescriptionApproved] = useState(
    fabric.descriptionApproved ?? Boolean(fabric.description?.trim())
  );
  const [composition, setComposition] = useState(fabric.composition);
  const [widthCm, setWidthCm] = useState(String(fabric.widthCm));
  const [gsm, setGsm] = useState(String(fabric.gsm));
  const [patternRepeat, setPatternRepeat] = useState(fabric.patternRepeat ?? '');
  const [pricePerMetre, setPricePerMetre] = useState(String(fabric.pricePerMetre));
  const [sellingUnit, setSellingUnit] = useState<'metre' | 'yard' | 'piece'>(
    fabric.sellingUnit ?? 'metre'
  );
  const [swatchAvailable, setSwatchAvailable] = useState(
    fabric.swatchAvailable !== false
  );
  const [collectionName, setCollectionName] = useState(fabric.collectionName ?? '');
  const [material, setMaterial] = useState<MaterialType>(fabric.material);
  const [fabricCategory, setFabricCategory] = useState(getFabricCategory(fabric));
  const [technique, setTechnique] = useState(getFabricTechnique(fabric));
  const [pattern, setPattern] = useState(getFabricPattern(fabric));
  const [opacity, setOpacity] = useState<OpacityLevel>(fabric.opacity);
  const [use, setUse] = useState<UseType>(fabric.use);
  const [weave, setWeave] = useState<WeavePattern>(fabric.weave);
  const [applications, setApplications] = useState<FinderUsageId[]>(
    getFabricApplications(fabric)
  );
  const [martindale, setMartindale] = useState(
    fabric.martindale !== undefined ? String(fabric.martindale) : ''
  );
  const [easyCare, setEasyCare] = useState(fabric.easyCare);
  const [careNote, setCareNote] = useState(fabric.careNote);
  const [photoUrl, setPhotoUrl] = useState(fabric.photoUrl ?? '');
  const [lifestylePhotoUrl, setLifestylePhotoUrl] = useState(
    fabric.lifestylePhotoUrl ?? ''
  );
  const [finderTags, setFinderTags] = useState((fabric.finderTags ?? []).join(', '));
  const [available, setAvailable] = useState(isFabricAvailable(fabric));
  const [liningAllowed, setLiningAllowed] = useState(
    fabric.liningAllowed !== false
  );
  const [variants, setVariants] = useState<FabricVariant[]>(() =>
    fabric.variants.map((v) => ({ ...v }))
  );

  // Multi-photo gallery state (up to 8 photos stored in fabricOverrides/{id}/photos)
  const [galleryPhotos, setGalleryPhotos] = useState<FabricPhoto[]>(() =>
    resolveFabricGalleryPhotos(fabric, [])
  );
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [photosDirty, setPhotosDirty] = useState(false);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeFabricPhotos(
      fabric.id,
      (remotePhotos) => {
        if (!photosDirty) {
          setGalleryPhotos(
            remotePhotos.length > 0
              ? remotePhotos
              : resolveFabricGalleryPhotos(fabric, [])
          );
        }
        setPhotosLoaded(true);
      },
      () => {
        setPhotosLoaded(true);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fabric.id]);

  const handleDraftDescription = () => {
    const draftSource: Fabric = {
      ...fabric,
      name: name.trim() || fabric.name,
      composition: composition.trim(),
      material,
      weave,
      pattern,
      opacity,
      use,
      applications,
      widthCm: parseInt(widthCm, 10) || fabric.widthCm,
      gsm: parseInt(gsm, 10) || fabric.gsm,
      martindale: martindale.trim() ? parseInt(martindale, 10) || undefined : undefined,
      careNote: careNote.trim(),
      patternRepeat: patternRepeat.trim() || undefined,
    };
    const drafted = draftPlainDescription(draftSource);
    setDescriptionDraft(drafted);
    setDescriptionApproved(false);
  };

  const handleApproveDraft = () => {
    if (!descriptionDraft.trim()) return;
    setDescription(descriptionDraft.trim());
    setDescriptionDraft('');
    setDescriptionApproved(true);
  };

  const handleUploadGalleryFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const remaining = MAX_FABRIC_PHOTOS - galleryPhotos.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_FABRIC_PHOTOS} photos per fabric.`);
      return;
    }

    const toProcess = Array.from(fileList).slice(0, remaining);
    if (fileList.length > remaining) {
      setError(
        `Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added (limit is ${MAX_FABRIC_PHOTOS}).`
      );
    }

    setUploadingPhotos(true);
    try {
      const added: FabricPhoto[] = [];
      for (const file of toProcess) {
        const compressed = await compressImageFileToDataUrl(file, {
          maxDim: 1000,
          maxLengthChars: 200_000,
        });
        added.push({
          id: `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          url: compressed,
          sortOrder: galleryPhotos.length + added.length,
          isMain: galleryPhotos.length === 0 && added.length === 0,
          isIllustrative: false,
          caption: '',
        });
      }
      if (added.length > 0) {
        setGalleryPhotos((prev) => [...prev, ...added].slice(0, MAX_FABRIC_PHOTOS));
        setPhotosDirty(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to compress one of the selected photos.'
      );
    } finally {
      setUploadingPhotos(false);
    }
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= galleryPhotos.length) return;
    setGalleryPhotos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((p, i) => ({ ...p, sortOrder: i }));
    });
    setPhotosDirty(true);
  };

  const setMainPhoto = (photoId: string) => {
    setGalleryPhotos((prev) =>
      prev.map((p) => ({ ...p, isMain: p.id === photoId }))
    );
    setPhotosDirty(true);
  };

  const removePhoto = (photoId: string) => {
    setGalleryPhotos((prev) => {
      const filtered = prev.filter((p) => p.id !== photoId);
      if (filtered.length > 0 && !filtered.some((p) => p.isMain)) {
        filtered[0] = { ...filtered[0], isMain: true };
      }
      return filtered.map((p, i) => ({ ...p, sortOrder: i }));
    });
    if (!photoId.startsWith('temp-') && !photoId.startsWith('legacy-')) {
      setRemovedPhotoIds((prev) => [...prev, photoId]);
    }
    setPhotosDirty(true);
  };

  const handleUploadImage = async (
    file: File | undefined,
    target: 'primary' | 'lifestyle'
  ) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      if (target === 'primary') setPhotoUrl(compressed);
      else setLifestylePhotoUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process image for Firestore storage.'
      );
    }
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now().toString(36)}`,
        name: 'New Shade',
        hex: '#CBBFA8',
        accentHex: '#928978',
        colourFamily: 'neutral',
        stockMetres: 25,
      },
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (name.trim().length < 2) {
      setError('Fabric name must be at least 2 characters.');
      return;
    }
    if (variants.length === 0) {
      setError('Keep at least one colour variant.');
      return;
    }

    const parsedPrice = Math.max(50, parseInt(pricePerMetre, 10) || fabric.pricePerMetre);
    const parsedWidth = Math.max(50, parseInt(widthCm, 10) || fabric.widthCm);
    const parsedGsm = Math.max(20, parseInt(gsm, 10) || fabric.gsm);
    const parsedMartindale = martindale.trim()
      ? Math.max(0, parseInt(martindale, 10) || 0)
      : undefined;

    const cleanVariants: FabricVariant[] = variants.map((v, idx) => ({
      ...v,
      id: v.id || `shade-${idx}`,
      name: v.name.trim() || `Shade ${idx + 1}`,
      hex: /^#[0-9a-fA-F]{6}$/.test(v.hex) ? v.hex : '#888888',
      accentHex: darkenHex(v.hex, 0.72),
      stockMetres: Math.max(0, Number(v.stockMetres) || 0),
    }));

    const variantStock: Record<string, number> = {};
    for (const v of cleanVariants) {
      variantStock[v.id] = v.stockMetres;
    }

    setSaving(true);
    try {
      let nextMainPhotoUrl = photoUrl.trim() || undefined;
      if (photosDirty && currentStaff) {
        const savedMain = await saveFabricPhotoList(
          fabric.id,
          galleryPhotos,
          removedPhotoIds,
          currentStaff
        );
        // Sync main photo URL onto the override doc only if it fits comfortably (< 180k chars)
        if (savedMain && savedMain.length <= 220_000) {
          nextMainPhotoUrl = savedMain;
        } else if (galleryPhotos.length === 0) {
          nextMainPhotoUrl = '';
        }
      }

      await onSave(fabric.id, {
        name: name.trim(),
        sku: sku.trim() || fabric.sku,
        tagline: tagline.trim() || fabric.tagline,
        description: description.trim(),
        descriptionDraft: descriptionDraft.trim() || '',
        descriptionApproved,
        composition: composition.trim() || fabric.composition,
        widthCm: parsedWidth,
        gsm: parsedGsm,
        patternRepeat: patternRepeat.trim() || '',
        pricePerMetre: parsedPrice,
        sellingUnit,
        swatchAvailable,
        collectionName: collectionName.trim() || undefined,
        material,
        fabricCategory,
        technique,
        pattern,
        opacity,
        use,
        weave,
        applications: applications.length > 0 ? applications : ['curtains'],
        martindale: parsedMartindale,
        easyCare,
        careNote: careNote.trim() || fabric.careNote,
        photoUrl: nextMainPhotoUrl,
        lifestylePhotoUrl: lifestylePhotoUrl.trim() || undefined,
        finderTags: finderTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        available,
        liningAllowed,
        variants: cleanVariants,
        variantStock,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save fabric changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${fabric.name}`}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white border border-[#D8D6D1] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#D8D6D1] flex items-center justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-mono tracking-[0.14em] uppercase text-[#6D6A65]">
              Full Catalogue Editor · {fabric.sku}
            </p>
            <h2 className="font-serif text-2xl text-[#171717]">{fabric.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close catalogue editor"
            className="p-2 text-[#6D6A65] hover:text-[#171717] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-6 text-xs"
        >
          {/* Core Identity & Pricing */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <label className="sm:col-span-2 block">
              <span className="block text-[#52504D] mb-1">Fabric Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">SKU</span>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 font-mono text-[#171717]"
              />
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Price (INR) *</span>
              <input
                type="number"
                min="50"
                value={pricePerMetre}
                onChange={(e) => setPricePerMetre(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 font-mono text-[#171717]"
              />
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">Selling Unit</span>
              <select
                value={sellingUnit}
                onChange={(e) =>
                  setSellingUnit(e.target.value as 'metre' | 'yard' | 'piece')
                }
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              >
                <option value="metre">Per Metre</option>
                <option value="yard">Per Yard</option>
                <option value="piece">Per Piece</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">Collection Tag</span>
              <input
                type="text"
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                placeholder="e.g., quiet-linen"
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
          </div>

          {/* Copy & Care */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="block text-[#52504D] mb-1">Tagline</span>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">Care Note</span>
              <input
                type="text"
                value={careNote}
                onChange={(e) => setCareNote(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
            <div className="sm:col-span-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#52504D] font-medium">
                  Live Description (visible to customers)
                </span>
                <button
                  type="button"
                  onClick={handleDraftDescription}
                  className="border border-[#171717] bg-white hover:bg-[#F5F4F1] px-2.5 py-1 text-[11px] font-medium text-[#171717] cursor-pointer"
                >
                  Draft from saved data
                </button>
              </div>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setDescriptionApproved(true);
                }}
                placeholder="2–3 plain lines covering how it looks and feels, where it suits, and one thing to know before buying."
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
              {descriptionDraft && (
                <div className="border border-[#A7957E] bg-[#FAF8F4] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#6D5B42]">
                      Draft — not visible to customers until approved
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApproveDraft}
                        className="inline-flex items-center gap-1 bg-[#171717] text-white px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve &amp; publish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDescriptionDraft('')}
                        className="px-2 py-1 text-[11px] text-[#52504D] hover:text-[#171717] cursor-pointer"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={descriptionDraft}
                    onChange={(e) => setDescriptionDraft(e.target.value)}
                    className="w-full bg-white border border-[#D8D6D1] px-3 py-2 text-[#171717]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Specifications */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-2 border-t border-[#D8D6D1]">
            <label className="block col-span-2">
              <span className="block text-[#52504D] mb-1">Composition</span>
              <input
                type="text"
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">Width (cm)</span>
              <input
                type="number"
                value={widthCm}
                onChange={(e) => setWidthCm(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 font-mono text-[#171717]"
              />
            </label>
            <label className="block">
              <span className="block text-[#52504D] mb-1">Weight (GSM)</span>
              <input
                type="number"
                value={gsm}
                onChange={(e) => setGsm(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 font-mono text-[#171717]"
              />
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Material</span>
              <select
                value={material}
                onChange={(e) => setMaterial(e.target.value as MaterialType)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                {(Object.keys(MATERIAL_LABELS) as MaterialType[]).map((m) => (
                  <option key={m} value={m}>
                    {MATERIAL_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Finder Category</span>
              <select
                value={fabricCategory}
                onChange={(e) => setFabricCategory(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                {taxonomy.fabricTypes.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Finish / Technique</span>
              <select
                value={technique}
                onChange={(e) => setTechnique(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                {taxonomy.techniques.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Pattern</span>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                <option value="plain">Plain / Solid</option>
                {taxonomy.patterns.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Opacity</span>
              <select
                value={opacity}
                onChange={(e) => setOpacity(e.target.value as OpacityLevel)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                <option value="sheer">Sheer</option>
                <option value="light-filtering">Light-filtering</option>
                <option value="dimout">Dimout</option>
                <option value="blackout">Blackout</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Primary Use</span>
              <select
                value={use}
                onChange={(e) => setUse(e.target.value as UseType)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                <option value="curtains">Curtains</option>
                <option value="upholstery">Upholstery</option>
                <option value="both">Both</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Weave</span>
              <select
                value={weave}
                onChange={(e) => setWeave(e.target.value as WeavePattern)}
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-2 text-[#171717]"
              >
                {WEAVE_OPTIONS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[#52504D] mb-1">Martindale Rubs</span>
              <input
                type="number"
                value={martindale}
                onChange={(e) => setMartindale(e.target.value)}
                placeholder="e.g., 55000"
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 font-mono text-[#171717]"
              />
            </label>

            <label className="block col-span-2 sm:col-span-2">
              <span className="block text-[#52504D] mb-1">
                Pattern Repeat (leave blank if plain / unknown)
              </span>
              <input
                type="text"
                value={patternRepeat}
                onChange={(e) => setPatternRepeat(e.target.value)}
                placeholder="e.g., 32 cm vertical · 18 cm horizontal"
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
          </div>

          {/* Applications, Status Toggles & Tags */}
          <div className="pt-2 border-t border-[#D8D6D1] space-y-3">
            <div className="flex flex-wrap gap-4">
              <span className="text-[#52504D] font-medium">Usages:</span>
              {USAGE_LABELS.map((u) => (
                <label key={u.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applications.includes(u.id)}
                    onChange={(e) =>
                      setApplications((prev) =>
                        e.target.checked
                          ? [...prev, u.id]
                          : prev.filter((x) => x !== u.id)
                      )
                    }
                  />
                  <span>{u.label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-5">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(e) => setAvailable(e.target.checked)}
                />
                <span>Available on Storefront</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={swatchAvailable}
                  onChange={(e) => setSwatchAvailable(e.target.checked)}
                />
                <span>Swatch Cutting Available</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={easyCare}
                  onChange={(e) => setEasyCare(e.target.checked)}
                />
                <span>Easy Care Washable</span>
              </label>
              {isNonSheerCurtainFabric({
                ...fabric,
                opacity,
                material,
                use,
                applications,
              }) && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liningAllowed}
                    onChange={(e) => setLiningAllowed(e.target.checked)}
                  />
                  <span>Allow Curtain Lining</span>
                </label>
              )}
            </div>

            <label className="block">
              <span className="block text-[#52504D] mb-1">
                Finder Tags (comma-separated)
              </span>
              <input
                type="text"
                value={finderTags}
                onChange={(e) => setFinderTags(e.target.value)}
                placeholder="e.g., quiet-linen, wide-width, coastal"
                className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2 text-[#171717]"
              />
            </label>
          </div>

          {/* Multi-Photo Gallery (up to 8 photos) */}
          <div className="pt-3 border-t border-[#D8D6D1] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-[#171717]">
                  Fabric Photos ({galleryPhotos.length}/{MAX_FABRIC_PHOTOS})
                </p>
                <p className="text-[11px] text-[#6D6A65]">
                  Upload up to {MAX_FABRIC_PHOTOS} photos, choose the main photo, reorder, link to a colour, or mark illustrative room scenes. Compressed automatically.
                </p>
              </div>
              <label
                className={`inline-flex items-center gap-1.5 px-3 py-2 border text-[11px] font-medium ${
                  galleryPhotos.length >= MAX_FABRIC_PHOTOS || uploadingPhotos
                    ? 'border-[#D8D6D1] bg-[#F5F4F1] text-[#8E8A82] cursor-not-allowed'
                    : 'border-[#171717] bg-[#171717] text-white hover:bg-black cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingPhotos ? 'Compressing...' : 'Upload Photos'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={
                    galleryPhotos.length >= MAX_FABRIC_PHOTOS || uploadingPhotos
                  }
                  className="sr-only"
                  onChange={(e) => {
                    void handleUploadGalleryFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {!photosLoaded ? (
              <p className="text-[11px] text-[#6D6A65]">Loading saved photos...</p>
            ) : galleryPhotos.length === 0 ? (
              <p className="text-[11px] text-[#6D6A65] bg-[#F5F4F1] border border-[#D8D6D1] p-3">
                No photos uploaded yet. Use &ldquo;Upload Photos&rdquo; to add up to {MAX_FABRIC_PHOTOS} images.
              </p>
            ) : (
              <div className="space-y-2">
                {galleryPhotos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className={`grid grid-cols-12 gap-2.5 items-center border p-2 ${
                      photo.isMain
                        ? 'border-[#171717] bg-[#FAF9F7]'
                        : 'border-[#D8D6D1] bg-[#F5F4F1]'
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `Photo ${idx + 1}`}
                      loading="lazy"
                      className="col-span-3 sm:col-span-2 w-full h-16 object-cover border border-black/10 bg-white"
                    />
                    <div className="col-span-9 sm:col-span-6 space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMainPhoto(photo.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[10.5px] font-medium cursor-pointer ${
                            photo.isMain
                              ? 'bg-[#171717] text-white border-[#171717]'
                              : 'bg-white text-[#171717] border-[#D8D6D1] hover:border-[#171717]'
                          }`}
                        >
                          <Star
                            className="w-3 h-3"
                            fill={photo.isMain ? 'currentColor' : 'none'}
                          />
                          <span>{photo.isMain ? 'Main photo' : 'Set main'}</span>
                        </button>
                        <label className="inline-flex items-center gap-1 text-[10.5px] text-[#52504D] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(photo.isIllustrative)}
                            onChange={(e) => {
                              setGalleryPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === photo.id
                                    ? { ...p, isIllustrative: e.target.checked }
                                    : p
                                )
                              );
                              setPhotosDirty(true);
                            }}
                          />
                          <span>Illustrative room image</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <select
                          aria-label={`Link photo ${idx + 1} to colour`}
                          value={photo.variantId ?? ''}
                          onChange={(e) => {
                            const nextVar = e.target.value || undefined;
                            setGalleryPhotos((prev) =>
                              prev.map((p) =>
                                p.id === photo.id
                                  ? { ...p, variantId: nextVar }
                                  : p
                              )
                            );
                            setPhotosDirty(true);
                          }}
                          className="bg-white border border-[#D8D6D1] px-2 py-1 text-[11px] text-[#171717]"
                        >
                          <option value="">All colours / general</option>
                          {variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              Colour: {v.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={photo.caption ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGalleryPhotos((prev) =>
                              prev.map((p) =>
                                p.id === photo.id ? { ...p, caption: val } : p
                              )
                            );
                            setPhotosDirty(true);
                          }}
                          placeholder="Short caption (optional)"
                          className="bg-white border border-[#D8D6D1] px-2 py-1 text-[11px] text-[#171717]"
                        />
                      </div>
                    </div>
                    <div className="col-span-12 sm:col-span-4 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePhoto(idx, -1)}
                        aria-label={`Move photo ${idx + 1} up`}
                        className="p-1.5 border border-[#D8D6D1] bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === galleryPhotos.length - 1}
                        onClick={() => movePhoto(idx, 1)}
                        aria-label={`Move photo ${idx + 1} down`}
                        className="p-1.5 border border-[#D8D6D1] bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label={`Delete photo ${idx + 1}`}
                        className="p-1.5 border border-[#E6C5C5] bg-white text-[#8A2C2C] hover:bg-[#F9EDED] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Legacy Single URL Fallback Inputs (collapsible) */}
            <details className="text-[11px] text-[#52504D]">
              <summary className="cursor-pointer hover:text-[#171717]">
                Legacy single photo URL fields (kept for backward compatibility)
              </summary>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="block">Primary Photo URL</span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="/src/assets/images/... or https://..."
                      className="flex-1 bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-1.5 text-[#171717]"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D8D6D1] bg-white cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) =>
                          handleUploadImage(e.target.files?.[0], 'primary')
                        }
                      />
                    </label>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="block">Room / Lifestyle Photo URL</span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={lifestylePhotoUrl}
                      onChange={(e) => setLifestylePhotoUrl(e.target.value)}
                      placeholder="/src/assets/images/... or https://..."
                      className="flex-1 bg-[#F5F4F1] border border-[#D8D6D1] px-2.5 py-1.5 text-[#171717]"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D8D6D1] bg-white cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) =>
                          handleUploadImage(e.target.files?.[0], 'lifestyle')
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>
            </details>
          </div>

          {/* Shade Variants */}
          <div className="pt-2 border-t border-[#D8D6D1] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#171717]">
                Colour Variants &amp; Roll Stock ({variants.length})
              </span>
              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1 border border-[#171717] bg-white px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Shade</span>
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div
                  key={v.id}
                  className="grid grid-cols-12 gap-2 items-center bg-[#F5F4F1] border border-[#D8D6D1] p-2"
                >
                  <input
                    type="color"
                    value={v.hex}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, hex: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-2 sm:col-span-1 h-8 w-full border border-[#D8D6D1] bg-white cursor-pointer"
                  />
                  <input
                    type="text"
                    value={v.name}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Shade name"
                    className="col-span-10 sm:col-span-4 bg-white border border-[#D8D6D1] px-2.5 py-1.5 text-[#171717]"
                  />
                  <select
                    value={v.colourFamily}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, colourFamily: e.target.value as ColourFamily }
                            : item
                        )
                      )
                    }
                    className="col-span-6 sm:col-span-3 bg-white border border-[#D8D6D1] px-2 py-1.5 text-[#171717]"
                  >
                    {COLOUR_FAMILIES.map((cf) => (
                      <option key={cf.value} value={cf.value}>
                        {cf.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={v.stockMetres}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                stockMetres: Math.max(
                                  0,
                                  parseInt(e.target.value, 10) || 0
                                ),
                              }
                            : item
                        )
                      )
                    }
                    className="col-span-4 sm:col-span-3 bg-white border border-[#D8D6D1] px-2 py-1.5 font-mono text-[#171717]"
                  />
                  <button
                    type="button"
                    disabled={variants.length <= 1}
                    onClick={() =>
                      setVariants((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-2 sm:col-span-1 flex justify-center text-[#8A2C2C] disabled:opacity-30 cursor-pointer"
                    aria-label={`Remove shade ${v.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2"
            >
              {error}
            </p>
          )}
        </form>

        <div className="px-6 py-4 border-t border-[#D8D6D1] bg-[#F5F4F1] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[#52504D] hover:text-[#171717] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={(e) => {
              const form = e.currentTarget
                .closest('[role="dialog"]')
                ?.querySelector('form');
              form?.requestSubmit();
            }}
            className="bg-[#171717] hover:bg-black disabled:opacity-50 text-white px-5 py-2.5 text-xs font-medium cursor-pointer"
          >
            {saving ? 'Saving Catalogue...' : 'Save All Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
