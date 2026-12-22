import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  BUDGET_BRACKETS,
  DEFAULT_TAXONOMY_CONFIG,
  LEATHER_DIFFERENCE_EXPLANATION,
  LIGHT_UPHOLSTERY_FREQUENCIES,
  getCategoryFollowUpCopy,
  getFabricCategory,
  getFabricMaterialLabel,
  getFabricPattern,
  getFabricTechnique,
  getSupportedBudgetBracketsForSelection,
  getSupportedCategoriesForUsage,
  getSupportedColoursForSelection,
  getSupportedCurtainLights,
  getSupportedCurtainLooks,
  getSupportedCurtainMaterials,
  getSupportedPatternsForSelection,
  getSupportedSheerLights,
  getSupportedSheerLooks,
  getSupportedSheerTypes,
  getSupportedTechniquesForCategory,
  getTechniqueLabelForCategory,
  recommendFabrics,
  shouldAskPatternStep,
  type BudgetBracketId,
  type CurtainLightId,
  type FabricRecommendation,
  type FinderQuery,
  type SheerLightId,
} from '../data/finderTaxonomy';
import { FABRICS, formatINR } from '../data/fabrics';
import { submitCustomerRequest } from '../lib/firestoreService';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { loadContact, saveContact } from '../lib/storage';
import {
  MEDIA_ASSETS,
  type CurtainLookId,
  type CurtainMaterialId,
  type CustomerRequestCategory,
  type Fabric,
  type FabricCategoryId,
  type FinderUsageId,
  type LightUpholsteryFrequencyId,
  type PatternId,
  type PreferredContactMethod,
  type SheerLookId,
  type SheerTypeId,
  type TaxonomyConfig,
  type TechniqueId,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

interface FabricFinderPageProps {
  fabrics?: Fabric[];
  taxonomy?: TaxonomyConfig;
  wishlistIds?: string[];
  finderSavedIds?: string[];
  onToggleWishlist?: (fabricId: string) => void;
  onToggleFinderSaved?: (fabricId: string) => void;
  onRequestRoomAdd?: (
    fabric: Fabric,
    variantId?: string,
    defaultMode?: 'curtains' | 'sheers' | 'upholstery' | 'swatch'
  ) => void;
  onSelectFabric: (fabricId: string) => void;
  onQuickAddSwatch: (fabric: Fabric, roomLabel: string) => void;
  onGoToCart: () => void;
}

type StepId =
  | 'usage'
  | 'usageFrequency'
  | 'fabricType'
  | 'technique'
  | 'curtainLook'
  | 'curtainMaterial'
  | 'curtainLight'
  | 'sheerLook'
  | 'sheerType'
  | 'sheerLight'
  | 'pattern'
  | 'colours'
  | 'budget';

const USAGE_OPTIONS: {
  id: FinderUsageId;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  roomLabel: string;
}[] = [
  {
    id: 'curtains',
    title: 'Curtains',
    subtitle: 'Full-length window drapery & privacy folds.',
    image: MEDIA_ASSETS.coverPhoto,
    alt: 'Floor-to-ceiling natural linen curtains',
    roomLabel: 'Living Room Curtains',
  },
  {
    id: 'sheers',
    title: 'Sheers',
    subtitle: 'Lightweight translucent weaves for natural daylight.',
    image: MEDIA_ASSETS.sheerArchitecturalDrape,
    alt: 'Sunlit sheer cotton voile drapery',
    roomLabel: 'Daylight Sheers',
  },
  {
    id: 'upholstery',
    title: 'Upholstery',
    subtitle: 'Sofas, lounge chairs & high-use daily seating.',
    image: MEDIA_ASSETS.editorialGalleryVelvet,
    alt: 'Tailored velvet upholstered sofa',
    roomLabel: 'Sofa & Seating Upholstery',
  },
  {
    id: 'light-upholstery',
    title: 'Light Upholstery',
    subtitle: 'Accent chairs, headboards, dining seats & cushions.',
    image: MEDIA_ASSETS.spaceDining,
    alt: 'Dining and accent chairs with refined upholstery',
    roomLabel: 'Accent & Light Upholstery',
  },
];

export function FabricFinderPage({
  fabrics = FABRICS,
  taxonomy = DEFAULT_TAXONOMY_CONFIG,
  wishlistIds = [],
  finderSavedIds = [],
  onToggleWishlist,
  onToggleFinderSaved,
  onRequestRoomAdd,
  onSelectFabric,
  onQuickAddSwatch,
  onGoToCart,
}: FabricFinderPageProps) {
  const [query, setQuery] = useState<Partial<FinderQuery>>({
    patterns: [],
    colours: [],
  });
  const [activeStep, setActiveStep] = useState<StepId>('usage');
  const [showResults, setShowResults] = useState(false);

  const [openHelpId, setOpenHelpId] = useState<string | null>(null);
  const [showLeatherNote, setShowLeatherNote] = useState(false);

  const [selectedVariantByFabric, setSelectedVariantByFabric] = useState<
    Record<string, string>
  >({});
  const [addedSwatches, setAddedSwatches] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const advanceTimerRef = useRef<number | null>(null);

  const cachedContact = useMemo(() => loadContact(), []);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enqName, setEnqName] = useState(cachedContact?.name ?? '');
  const [enqPhone, setEnqPhone] = useState(cachedContact?.phone ?? '');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqContactMethod, setEnqContactMethod] =
    useState<PreferredContactMethod>('WhatsApp');
  const [enqQuantity, setEnqQuantity] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqConfirmedCode, setEnqConfirmedCode] = useState<string | null>(null);
  const [enqSubmitId, setEnqSubmitId] = useState(() =>
    `finder_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const computeStepSequence = (targetQuery: Partial<FinderQuery>): StepId[] => {
    const usage = targetQuery.usage;
    if (!usage) return ['usage'];

    const scopedQuery = { ...targetQuery, usage };

    if (usage === 'upholstery' || usage === 'light-upholstery') {
      const steps: StepId[] =
        usage === 'light-upholstery'
          ? ['usage', 'usageFrequency', 'fabricType']
          : ['usage', 'fabricType'];
      const selectedCat = targetQuery.fabricCategory;
      if (selectedCat && selectedCat !== 'no-preference') {
        const followCopy = getCategoryFollowUpCopy(selectedCat);
        const supportedTechs = getSupportedTechniquesForCategory(
          fabrics,
          taxonomy,
          usage,
          selectedCat,
          targetQuery.usageFrequency
        );
        if (!followCopy.skipsTechniqueToPattern && supportedTechs.length > 1) {
          steps.push('technique');
        }
        if (shouldAskPatternStep(fabrics, taxonomy, scopedQuery)) {
          steps.push('pattern');
        }
      }
      if (getSupportedColoursForSelection(fabrics, taxonomy, scopedQuery).length > 1) {
        steps.push('colours');
      }
      if (
        getSupportedBudgetBracketsForSelection(fabrics, scopedQuery).pricedBrackets
          .length > 1
      ) {
        steps.push('budget');
      }
      return steps;
    }

    if (usage === 'curtains') {
      const steps: StepId[] = ['usage', 'curtainLook'];
      if (getSupportedCurtainMaterials(fabrics, targetQuery.curtainLook).length > 1) {
        steps.push('curtainMaterial');
      }
      if (
        getSupportedCurtainLights(
          fabrics,
          targetQuery.curtainLook,
          targetQuery.curtainMaterial
        ).length > 1
      ) {
        steps.push('curtainLight');
      }
      if (shouldAskPatternStep(fabrics, taxonomy, scopedQuery)) {
        steps.push('pattern');
      }
      if (getSupportedColoursForSelection(fabrics, taxonomy, scopedQuery).length > 1) {
        steps.push('colours');
      }
      if (
        getSupportedBudgetBracketsForSelection(fabrics, scopedQuery).pricedBrackets
          .length > 1
      ) {
        steps.push('budget');
      }
      return steps;
    }

    const steps: StepId[] = ['usage', 'sheerLook'];
    if (getSupportedSheerTypes(fabrics, targetQuery.sheerLook).length > 1) {
      steps.push('sheerType');
    }
    if (
      getSupportedSheerLights(
        fabrics,
        targetQuery.sheerLook,
        targetQuery.sheerType
      ).length > 1
    ) {
      steps.push('sheerLight');
    }
    if (shouldAskPatternStep(fabrics, taxonomy, scopedQuery)) {
      steps.push('pattern');
    }
    if (getSupportedColoursForSelection(fabrics, taxonomy, scopedQuery).length > 1) {
      steps.push('colours');
    }
    if (
      getSupportedBudgetBracketsForSelection(fabrics, scopedQuery).pricedBrackets
        .length > 1
    ) {
      steps.push('budget');
    }
    return steps;
  };

  const stepSequence = useMemo<StepId[]>(
    () => computeStepSequence(query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fabrics, taxonomy, query]
  );

  const safeStepIndex = Math.max(0, stepSequence.indexOf(activeStep));
  const currentStep = stepSequence[safeStepIndex] ?? 'usage';

  const scheduleStepAdvance = (stepId: StepId, nextQuery: Partial<FinderQuery>) => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
    }
    setOpenHelpId(null);
    const nextSeq = computeStepSequence(nextQuery);
    const idx = nextSeq.indexOf(stepId);
    advanceTimerRef.current = window.setTimeout(() => {
      if (idx >= 0 && idx < nextSeq.length - 1) {
        setActiveStep(nextSeq[idx + 1]);
      } else {
        setShowResults(true);
      }
    }, 170);
  };

  const immediateNextStep = (stepId: StepId, nextQuery: Partial<FinderQuery>) => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
    }
    setOpenHelpId(null);
    const nextSeq = computeStepSequence(nextQuery);
    const idx = nextSeq.indexOf(stepId);
    if (idx >= 0 && idx < nextSeq.length - 1) {
      setActiveStep(nextSeq[idx + 1]);
    } else {
      setShowResults(true);
    }
  };

  const handleBack = () => {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setOpenHelpId(null);
    if (showResults) {
      setShowResults(false);
      setActiveStep(stepSequence[stepSequence.length - 1] ?? 'usage');
      return;
    }
    if (safeStepIndex > 0) {
      setActiveStep(stepSequence[safeStepIndex - 1]);
    }
  };

  const handleRestart = () => {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setQuery({ patterns: [], colours: [] });
    setActiveStep('usage');
    setShowResults(false);
    setOpenHelpId(null);
    setShowLeatherNote(false);
    setSelectedVariantByFabric({});
    setAddedSwatches({});
  };

  const handleSelectUsage = (usage: FinderUsageId) => {
    const nextQuery: Partial<FinderQuery> = {
      usage,
      patterns: [],
      colours: query.colours ?? [],
      budget: query.budget,
    };
    setQuery(nextQuery);
    setShowResults(false);
    setShowLeatherNote(false);
    scheduleStepAdvance('usage', nextQuery);
  };

  const handleSelectUsageFrequency = (freq: LightUpholsteryFrequencyId) => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      usageFrequency: freq,
      fabricCategory: undefined,
      technique: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('usageFrequency', nextQuery);
  };

  const handleSelectFabricCategory = (cat: FabricCategoryId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      fabricCategory: cat,
      technique: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('fabricType', nextQuery);
  };

  const handleSelectTechnique = (tech: TechniqueId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      technique: tech,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('technique', nextQuery);
  };

  const handleSelectCurtainLook = (look: CurtainLookId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      curtainLook: look,
      curtainMaterial: undefined,
      curtainLight: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('curtainLook', nextQuery);
  };

  const handleSelectCurtainMaterial = (mat: CurtainMaterialId) => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      curtainMaterial: mat,
      curtainLight: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('curtainMaterial', nextQuery);
  };

  const handleSelectCurtainLight = (light: CurtainLightId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      curtainLight: light,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('curtainLight', nextQuery);
  };

  const handleSelectSheerLook = (look: SheerLookId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      sheerLook: look,
      sheerType: undefined,
      sheerLight: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('sheerLook', nextQuery);
  };

  const handleSelectSheerType = (sheerType: SheerTypeId) => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      sheerType,
      sheerLight: undefined,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('sheerType', nextQuery);
  };

  const handleSelectSheerLight = (light: SheerLightId | 'no-preference') => {
    const nextQuery: Partial<FinderQuery> = {
      ...query,
      sheerLight: light,
      patterns: [],
    };
    setQuery(nextQuery);
    scheduleStepAdvance('sheerLight', nextQuery);
  };

  const togglePattern = (patternId: PatternId) => {
    setQuery((prev) => {
      const existing = prev.patterns ?? [];
      const next = existing.includes(patternId)
        ? existing.filter((p) => p !== patternId)
        : [...existing, patternId];
      return { ...prev, patterns: next };
    });
  };

  const toggleColour = (colourId: string) => {
    setQuery((prev) => {
      const existing = prev.colours ?? [];
      const next = existing.includes(colourId)
        ? existing.filter((c) => c !== colourId)
        : [...existing, colourId];
      return { ...prev, colours: next };
    });
  };

  const handleSelectBudget = (budgetId: BudgetBracketId) => {
    setQuery((prev) => ({ ...prev, budget: budgetId }));
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => {
      setShowResults(true);
    }, 170);
  };

  // Explicit Continue / Skip button handler so every screen consistently supports Back + Continue
  const handleContinueAction = () => {
    switch (currentStep) {
      case 'usage':
        if (query.usage) {
          immediateNextStep('usage', query);
        }
        break;
      case 'usageFrequency':
        if (query.usageFrequency) {
          immediateNextStep('usageFrequency', query);
        } else {
          const next = { ...query, usageFrequency: 'not-sure' as LightUpholsteryFrequencyId };
          setQuery(next);
          immediateNextStep('usageFrequency', next);
        }
        break;
      case 'fabricType':
        if (query.fabricCategory) {
          immediateNextStep('fabricType', query);
        } else {
          const next = { ...query, fabricCategory: 'no-preference' as const };
          setQuery(next);
          immediateNextStep('fabricType', next);
        }
        break;
      case 'technique':
        if (query.technique) {
          immediateNextStep('technique', query);
        } else {
          const next = { ...query, technique: 'no-preference' as const };
          setQuery(next);
          immediateNextStep('technique', next);
        }
        break;
      case 'curtainLook':
        if (query.curtainLook) {
          immediateNextStep('curtainLook', query);
        } else {
          const next = { ...query, curtainLook: 'not-sure' as CurtainLookId };
          setQuery(next);
          immediateNextStep('curtainLook', next);
        }
        break;
      case 'curtainMaterial':
        if (query.curtainMaterial) {
          immediateNextStep('curtainMaterial', query);
        } else {
          const next = { ...query, curtainMaterial: 'no-preference' as CurtainMaterialId };
          setQuery(next);
          immediateNextStep('curtainMaterial', next);
        }
        break;
      case 'curtainLight':
        if (query.curtainLight) {
          immediateNextStep('curtainLight', query);
        } else {
          const next = { ...query, curtainLight: 'no-preference' as const };
          setQuery(next);
          immediateNextStep('curtainLight', next);
        }
        break;
      case 'sheerLook':
        if (query.sheerLook) {
          immediateNextStep('sheerLook', query);
        } else {
          const next = { ...query, sheerLook: 'not-sure' as SheerLookId };
          setQuery(next);
          immediateNextStep('sheerLook', next);
        }
        break;
      case 'sheerType':
        if (query.sheerType) {
          immediateNextStep('sheerType', query);
        } else {
          const next = { ...query, sheerType: 'no-preference' as SheerTypeId };
          setQuery(next);
          immediateNextStep('sheerType', next);
        }
        break;
      case 'sheerLight':
        if (query.sheerLight) {
          immediateNextStep('sheerLight', query);
        } else {
          const next = { ...query, sheerLight: 'no-preference' as const };
          setQuery(next);
          immediateNextStep('sheerLight', next);
        }
        break;
      case 'pattern':
        immediateNextStep('pattern', query);
        break;
      case 'colours':
        immediateNextStep('colours', query);
        break;
      case 'budget':
        if (!query.budget) {
          setQuery((prev) => ({ ...prev, budget: 'not-sure' }));
        }
        setShowResults(true);
        break;
      default:
        break;
    }
  };

  // Adaptive option collections
  const activeUsage = query.usage ?? 'upholstery';
  const supportedCategories = useMemo(
    () =>
      getSupportedCategoriesForUsage(
        fabrics,
        taxonomy,
        activeUsage,
        query.usageFrequency
      ),
    [fabrics, taxonomy, activeUsage, query.usageFrequency]
  );
  const supportedTechniques = useMemo(() => {
    if (!query.fabricCategory || query.fabricCategory === 'no-preference') return [];
    return getSupportedTechniquesForCategory(
      fabrics,
      taxonomy,
      activeUsage,
      query.fabricCategory,
      query.usageFrequency
    );
  }, [fabrics, taxonomy, activeUsage, query.fabricCategory, query.usageFrequency]);
  const supportedPatterns = useMemo(
    () => getSupportedPatternsForSelection(fabrics, taxonomy, query),
    [fabrics, taxonomy, query]
  );
  const supportedCurtainLooks = useMemo(
    () => getSupportedCurtainLooks(fabrics),
    [fabrics]
  );
  const supportedCurtainMaterials = useMemo(
    () => getSupportedCurtainMaterials(fabrics, query.curtainLook),
    [fabrics, query.curtainLook]
  );
  const supportedCurtainLights = useMemo(
    () =>
      getSupportedCurtainLights(
        fabrics,
        query.curtainLook,
        query.curtainMaterial
      ),
    [fabrics, query.curtainLook, query.curtainMaterial]
  );
  const supportedSheerLooks = useMemo(
    () => getSupportedSheerLooks(fabrics),
    [fabrics]
  );
  const supportedSheerTypes = useMemo(
    () => getSupportedSheerTypes(fabrics, query.sheerLook),
    [fabrics, query.sheerLook]
  );
  const supportedSheerLights = useMemo(
    () =>
      getSupportedSheerLights(
        fabrics,
        query.sheerLook,
        query.sheerType
      ),
    [fabrics, query.sheerLook, query.sheerType]
  );
  const supportedColours = useMemo(
    () => getSupportedColoursForSelection(fabrics, taxonomy, query),
    [fabrics, taxonomy, query]
  );
  const supportedBudgets = useMemo(
    () => getSupportedBudgetBracketsForSelection(fabrics, query),
    [fabrics, query]
  );

  const bundle = useMemo(() => {
    if (!showResults || !query.usage) return null;
    const fullQuery: FinderQuery = {
      usage: query.usage,
      usageFrequency: query.usageFrequency,
      fabricCategory: query.fabricCategory,
      technique: query.technique,
      curtainLook: query.curtainLook,
      curtainMaterial: query.curtainMaterial,
      curtainLight: query.curtainLight,
      sheerLook: query.sheerLook,
      sheerType: query.sheerType,
      sheerLight: query.sheerLight,
      patterns: query.patterns ?? [],
      colours: query.colours ?? [],
      budget: query.budget,
    };
    return recommendFabrics(fullQuery, fabrics, taxonomy);
  }, [showResults, query, fabrics, taxonomy]);

  const usageMeta = USAGE_OPTIONS.find((u) => u.id === query.usage);

  const summaryTokens = useMemo(() => {
    const items: { label: string; step: StepId }[] = [];
    if (usageMeta) items.push({ label: usageMeta.title, step: 'usage' });

    if (query.usage === 'light-upholstery' && query.usageFrequency) {
      const fLabel =
        LIGHT_UPHOLSTERY_FREQUENCIES.find((f) => f.id === query.usageFrequency)?.label ??
        query.usageFrequency;
      items.push({ label: fLabel, step: 'usageFrequency' });
    }

    if (query.usage === 'upholstery' || query.usage === 'light-upholstery') {
      if (query.fabricCategory) {
        const catName =
          query.fabricCategory === 'no-preference'
            ? 'All materials'
            : taxonomy.fabricTypes.find((t) => t.id === query.fabricCategory)?.label ??
              query.fabricCategory;
        items.push({ label: catName, step: 'fabricType' });
      }
      if (query.technique && query.fabricCategory && query.fabricCategory !== 'no-preference') {
        const techName =
          query.technique === 'no-preference'
            ? 'Any finish'
            : getTechniqueLabelForCategory(
                query.technique,
                query.fabricCategory,
                taxonomy
              );
        items.push({ label: techName, step: 'technique' });
      }
    } else if (query.usage === 'curtains') {
      if (query.curtainLook) {
        const lk =
          query.curtainLook === 'no-preference' || query.curtainLook === 'not-sure'
            ? 'Open look'
            : supportedCurtainLooks.find((l) => l.id === query.curtainLook)?.label ??
              query.curtainLook;
        items.push({ label: lk, step: 'curtainLook' });
      }
      if (query.curtainMaterial) {
        const mt =
          query.curtainMaterial === 'no-preference'
            ? 'Any material'
            : supportedCurtainMaterials.find((m) => m.id === query.curtainMaterial)?.label ??
              query.curtainMaterial;
        items.push({ label: mt, step: 'curtainMaterial' });
      }
      if (query.curtainLight) {
        const lt =
          query.curtainLight === 'no-preference'
            ? 'Any light'
            : supportedCurtainLights.find((l) => l.id === query.curtainLight)?.label ??
              query.curtainLight;
        items.push({ label: lt, step: 'curtainLight' });
      }
    } else if (query.usage === 'sheers') {
      if (query.sheerLook) {
        const lk =
          query.sheerLook === 'no-preference' || query.sheerLook === 'not-sure'
            ? 'Open look'
            : supportedSheerLooks.find((l) => l.id === query.sheerLook)?.label ??
              query.sheerLook;
        items.push({ label: lk, step: 'sheerLook' });
      }
      if (query.sheerType) {
        const st =
          query.sheerType === 'no-preference'
            ? 'Any sheer'
            : supportedSheerTypes.find((s) => s.id === query.sheerType)?.label ??
              query.sheerType;
        items.push({ label: st, step: 'sheerType' });
      }
      if (query.sheerLight) {
        const lt =
          query.sheerLight === 'no-preference'
            ? 'Any daylight'
            : supportedSheerLights.find((l) => l.id === query.sheerLight)?.label ??
              query.sheerLight;
        items.push({ label: lt, step: 'sheerLight' });
      }
    }

    if (query.patterns && query.patterns.length > 0) {
      const names = query.patterns.map(
        (pid) => taxonomy.patterns.find((p) => p.id === pid)?.label ?? pid
      );
      items.push({ label: names.join(', '), step: 'pattern' });
    }

    if (query.colours && query.colours.length > 0) {
      const names = query.colours.map(
        (cid) => taxonomy.colours.find((c) => c.id === cid)?.label ?? cid
      );
      items.push({ label: names.join(', '), step: 'colours' });
    }

    if (query.budget) {
      const bLabel =
        BUDGET_BRACKETS.find((b) => b.id === query.budget)?.label ?? query.budget;
      items.push({ label: bLabel, step: 'budget' });
    }

    return items;
  }, [
    usageMeta,
    query,
    taxonomy,
    supportedCurtainLooks,
    supportedCurtainMaterials,
    supportedCurtainLights,
    supportedSheerLooks,
    supportedSheerTypes,
    supportedSheerLights,
  ]);

  const handleSubmitFinderEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (enqSubmitting) return;
    setEnqError(null);

    if (!enqName.trim() || enqName.trim().length < 2) {
      setEnqError('Please enter your name.');
      return;
    }
    if (!isValidIndianMobile(enqPhone)) {
      setEnqError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (enqContactMethod === 'Email' && !enqEmail.trim().includes('@')) {
      setEnqError('Please provide an email address.');
      return;
    }

    const catMap: Record<FinderUsageId, CustomerRequestCategory> = {
      curtains: 'Curtain enquiry',
      sheers: 'Sheer enquiry',
      upholstery: 'Upholstery enquiry',
      'light-upholstery': 'Upholstery enquiry',
    };

    const summaryRecord: Record<string, string | string[]> = {};
    summaryTokens.forEach((t) => {
      summaryRecord[t.step] = t.label;
    });
    if (query.patterns && query.patterns.length > 0) {
      summaryRecord.patterns = query.patterns;
    }
    if (query.colours && query.colours.length > 0) {
      summaryRecord.colours = query.colours;
    }

    const topRec = bundle?.bestMatches[0] ?? bundle?.similarAlternatives[0];
    const colourSummary =
      (query.colours ?? [])
        .map((cid) => taxonomy.colours.find((c) => c.id === cid)?.label ?? cid)
        .join(', ') || undefined;
    const budgetLabel = query.budget
      ? BUDGET_BRACKETS.find((b) => b.id === query.budget)?.label
      : undefined;

    setEnqSubmitting(true);
    try {
      const normalizedPhone = normalizeIndianMobile(enqPhone);
      saveContact({
        name: enqName.trim(),
        phone: normalizedPhone,
        address: cachedContact?.address ?? '',
      });
      const res = await submitCustomerRequest({
        category: query.usage ? catMap[query.usage] : 'Fabric enquiry',
        customerName: enqName.trim(),
        phone: normalizedPhone,
        email: enqEmail.trim() || undefined,
        preferredContactMethod: enqContactMethod,
        fabricId: topRec?.fabric.id,
        fabricName: topRec?.fabric.name,
        fabricSku: topRec?.fabric.sku,
        variantName: topRec?.matchedVariant.name,
        fabricPhotoUrl: topRec?.fabric.photoUrl,
        preferredColour: colourSummary,
        budget: budgetLabel,
        requiredQuantity: enqQuantity.trim() || undefined,
        intendedApplication: usageMeta?.title ?? 'Fabric consultation',
        message:
          enqMessage.trim() ||
          `Fabric Finder brief: ${summaryTokens.map((t) => t.label).join(' · ')}`,
        finderSummary: summaryRecord,
        clientSubmitId: enqSubmitId,
      });
      setEnqConfirmedCode(res.requestCode);
    } catch {
      setEnqError('Could not send request right now. Please try again.');
    } finally {
      setEnqSubmitting(false);
    }
  };

  const handleOrderSwatch = (rec: FabricRecommendation) => {
    const chosenId =
      selectedVariantByFabric[rec.fabric.id] ?? rec.matchedVariant.id;
    const chosenVariant =
      rec.fabric.variants.find((v) => v.id === chosenId) ?? rec.matchedVariant;

    if (onRequestRoomAdd) {
      onRequestRoomAdd(rec.fabric, chosenVariant.id, 'swatch');
      return;
    }

    const reorderedVariants = [
      chosenVariant,
      ...rec.fabric.variants.filter((v) => v.id !== chosenVariant.id),
    ];
    onQuickAddSwatch(
      { ...rec.fabric, variants: reorderedVariants },
      usageMeta?.roomLabel ?? 'Selected Room'
    );
    setAddedSwatches((prev) => ({
      ...prev,
      [`${rec.fabric.id}:${chosenVariant.id}`]: true,
    }));
  };

  const renderResultCard = (rec: FabricRecommendation) => {
    const f = rec.fabric;
    const activeVariantId =
      selectedVariantByFabric[f.id] ?? rec.matchedVariant.id;
    const activeVariant =
      f.variants.find((v) => v.id === activeVariantId) ?? rec.matchedVariant;

    const materialLabel = getFabricMaterialLabel(f, taxonomy);
    const techLabel = getTechniqueLabelForCategory(
      getFabricTechnique(f),
      getFabricCategory(f),
      taxonomy
    );
    const patternId = getFabricPattern(f);
    const patternLabel =
      patternId !== 'plain'
        ? taxonomy.patterns.find((p) => p.id === patternId)?.label ?? patternId
        : null;

    const typeSummary = [materialLabel, techLabel, patternLabel]
      .filter(Boolean)
      .filter((part, idx, arr) => idx === 0 || part !== arr[idx - 1])
      .join(' · ');

    const swatchKey = `${f.id}:${activeVariant.id}`;
    const isAdded = Boolean(addedSwatches[swatchKey]);
    const isSavedPick =
      wishlistIds.includes(f.id) || finderSavedIds.includes(f.id);

    return (
      <article
        key={f.id}
        className="group flex flex-col border border-[#D6D6D3] bg-[#FFFFFF] hover:border-[#111111] transition-colors"
      >
        <div className="relative">
          <button
            type="button"
            onClick={() => onSelectFabric(f.id)}
            className="aspect-[4/3] w-full overflow-hidden border-b border-[#D6D6D3] bg-[#F6F5F2] cursor-pointer block text-left"
          >
            <FabricSwatch
              hex={activeVariant.hex}
              accentHex={activeVariant.accentHex}
              weave={f.weave}
              opacity={f.opacity}
              view={
                f.photoUrl
                  ? 'flat'
                  : query.usage === 'curtains' || query.usage === 'sheers'
                    ? 'drape'
                    : 'flat'
              }
              photoUrl={f.photoUrl}
              className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              label={`${f.name} in ${activeVariant.name}`}
            />
          </button>

          {(onToggleFinderSaved || onToggleWishlist) && (
            <button
              type="button"
              onClick={() => {
                if (onToggleFinderSaved) onToggleFinderSaved(f.id);
                if (onToggleWishlist && !wishlistIds.includes(f.id)) {
                  onToggleWishlist(f.id);
                }
              }}
              aria-label={isSavedPick ? `Saved ${f.name}` : `Save ${f.name}`}
              className={`absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-mono uppercase tracking-[0.1em] border cursor-pointer transition-colors ${
                isSavedPick
                  ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                  : 'bg-[#FFFFFF]/95 text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
              }`}
            >
              <Bookmark
                className="w-3 h-3"
                fill={isSavedPick ? 'currentColor' : 'none'}
              />
              <span>{isSavedPick ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <button
                type="button"
                onClick={() => onSelectFabric(f.id)}
                className="text-left font-display font-bold text-lg uppercase tracking-[-0.01em] text-[#111111] hover:underline underline-offset-4 cursor-pointer"
              >
                {f.name}
              </button>
              <span className="font-mono text-xs tabular-nums text-[#111111] shrink-0">
                {formatINR(f.pricePerMetre)}/m
              </span>
            </div>

            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#66635E]">
              {typeSummary} · {activeVariant.name}
            </p>

            {/* Interactive colour switch */}
            {f.variants.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {f.variants.map((v) => {
                  const isSelected = v.id === activeVariant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      title={v.name}
                      aria-label={`Preview ${f.name} in ${v.name}`}
                      onClick={() =>
                        setSelectedVariantByFabric((prev) => ({
                          ...prev,
                          [f.id]: v.id,
                        }))
                      }
                      className={`w-4 h-4 border cursor-pointer transition-transform ${
                        isSelected
                          ? 'border-[#111111] ring-1 ring-[#111111] ring-offset-1 scale-110'
                          : 'border-black/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: v.hex }}
                    />
                  );
                })}
              </div>
            )}

            <p className="text-xs text-[#4D4B47] leading-relaxed pt-2 border-t border-[#EAEAEA]">
              {rec.reason}
            </p>
          </div>

          <div className="pt-3 border-t border-[#D6D6D3] grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectFabric(f.id)}
              className="border border-[#111111] bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111] px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer transition-colors"
            >
              View Fabric
            </button>
            {isAdded ? (
              <button
                type="button"
                onClick={onGoToCart}
                className="inline-flex items-center justify-center gap-1.5 bg-[#111111] text-[#FFFFFF] px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>In Cart</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOrderSwatch(rec)}
                className="bg-[#111111] hover:bg-[#000000] text-[#FFFFFF] px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer transition-colors"
              >
                Order Swatch
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  /* ═════════════════════════════════════════════════════════════════════════
     RESULTS SCREEN — "WE FOUND YOUR FABRICS."
     ═════════════════════════════════════════════════════════════════════════ */
  if (showResults && bundle) {
    return (
      <div className="bg-[#FFFFFF] min-h-[82vh]">
        <div className="animate-finder-step max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-16">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D6D6D3] text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#66635E]">
            <span>ALFY HOMES / FABRIC FINDER · {usageMeta?.title}</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="text-[#111111] hover:underline underline-offset-4 cursor-pointer"
              >
                Refine last answer
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1 text-[#111111] hover:underline underline-offset-4 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Start over</span>
              </button>
            </div>
          </div>

          {/* Minimal Completed Progress Hairline */}
          <div className="w-full h-[2px] bg-[#111111]" />

          {/* Headline + Actions */}
          <div className="pt-8 pb-7 border-b border-[#D6D6D3] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <h1 className="font-display font-extrabold text-[clamp(2.1rem,4.5vw,4rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98] text-balance">
                We Found Your Fabrics.
              </h1>
              <p className="mt-3 font-editorial-serif text-lg text-[#4D4B47] max-w-xl leading-relaxed">
                Curated strictly from live showroom stock matching your texture, craft, and shade preferences.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEnqConfirmedCode(null);
                  setEnqSubmitId(
                    `finder_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
                  );
                  setEnquiryOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] hover:bg-[#F6F5F2] px-4 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111] cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask Specialists</span>
              </button>
              <button
                type="button"
                onClick={onGoToCart}
                className="inline-flex items-center gap-1.5 bg-[#111111] hover:bg-[#000000] text-[#FFFFFF] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                <span>Open Room Cart</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Editable Brief Trail */}
          {summaryTokens.length > 0 && (
            <div className="py-4 border-b border-[#EAEAEA] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7957E]">
                Brief:
              </span>
              {summaryTokens.map((tok, i) => (
                <button
                  key={`${tok.step}-${tok.label}`}
                  type="button"
                  onClick={() => {
                    setShowResults(false);
                    setActiveStep(tok.step);
                  }}
                  className="text-[#111111] hover:underline underline-offset-4 cursor-pointer"
                  title="Edit selection"
                >
                  {tok.label}
                  {i < summaryTokens.length - 1 ? ' ·' : ''}
                </button>
              ))}
            </div>
          )}

          {/* Direct Specialist Enquiry Drawer */}
          {enquiryOpen && (
            <div className="mt-8 border border-[#111111] bg-[#F6F5F2] p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D6D6D3]">
                <div>
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#A7957E]">
                    Studio Specialist Desk
                  </p>
                  <h2 className="font-display font-bold text-2xl uppercase text-[#111111] mt-1">
                    Send Your Brief to Our Team
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(false)}
                  className="p-1.5 text-[#525252] hover:text-[#111111] cursor-pointer"
                  aria-label="Close specialist enquiry form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {enqConfirmedCode ? (
                <div className="py-6 space-y-3">
                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#111111]">
                    Confirmed · Reference {enqConfirmedCode}
                  </p>
                  <p className="text-sm text-[#4D4B47]">
                    Thank you, {enqName}. Our showroom specialists will reach out via {enqContactMethod}.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitFinderEnquiry}
                  className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Phone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={enqPhone}
                      onChange={(e) => setEnqPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      value={enqEmail}
                      onChange={(e) => setEnqEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Contact Via
                    </label>
                    <select
                      value={enqContactMethod}
                      onChange={(e) =>
                        setEnqContactMethod(e.target.value as PreferredContactMethod)
                      }
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Phone">Phone Call</option>
                      <option value="Email">Email</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Dimensions / Yardage
                    </label>
                    <input
                      type="text"
                      value={enqQuantity}
                      onChange={(e) => setEnqQuantity(e.target.value)}
                      placeholder="e.g. 24 metres or 2 windows"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#66635E] mb-1.5">
                      Notes
                    </label>
                    <input
                      type="text"
                      value={enqMessage}
                      onChange={(e) => setEnqMessage(e.target.value)}
                      placeholder="Sunlight, sofa frame, or timeline"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6D6D3] focus:border-[#111111] outline-none text-[#111111]"
                    />
                  </div>

                  {enqError && (
                    <p className="sm:col-span-2 lg:col-span-3 text-xs text-red-700">
                      {enqError}
                    </p>
                  )}

                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={enqSubmitting}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] hover:bg-[#000000] disabled:opacity-50 text-[#FFFFFF] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{enqSubmitting ? 'Sending...' : 'Send Enquiry'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {bundle.strictBudgetMissed && (
            <div className="mt-6 border border-[#D6D6D3] bg-[#F6F5F2] p-5 text-xs text-[#4D4B47]">
              No exact match was available within {bundle.strictBudgetLabel}/m. Closest matching textiles are shown in Similar Alternatives below with transparent per-metre pricing.
            </div>
          )}

          {/* 01 Best Matches */}
          <section className="mt-10">
            <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#D6D6D3]">
              <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111]">
                01 · Best Matches
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#66635E]">
                {bundle.bestMatches.length}{' '}
                {bundle.bestMatches.length === 1 ? 'cloth' : 'cloths'}
              </span>
            </div>

            {bundle.bestMatches.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {bundle.bestMatches.map(renderResultCard)}
              </div>
            ) : (
              <div className="mt-6 border border-[#D6D6D3] bg-[#F6F5F2] p-6 text-sm text-[#4D4B47]">
                No fabric matched every constraint simultaneously — explore the closest weaves below or click any brief step above to adjust.
              </div>
            )}
          </section>

          {/* 02 Similar Alternatives */}
          {bundle.similarAlternatives.length > 0 && (
            <section className="mt-14">
              <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#D6D6D3]">
                <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111]">
                  02 · Similar Alternatives
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#66635E]">
                  {bundle.similarAlternatives.length} options
                </span>
              </div>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {bundle.similarAlternatives.map(renderResultCard)}
              </div>
            </section>
          )}

          {/* 03 Discover Something New */}
          {bundle.discoverNew.length > 0 && (
            <section className="mt-14">
              <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#D6D6D3]">
                <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111]">
                  03 · Discover Something New
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#66635E]">
                  {bundle.discoverNew.length} curated suggestions
                </span>
              </div>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {bundle.discoverNew.map(renderResultCard)}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════════════
     GUIDED QUESTIONNAIRE — ONE QUESTION. ONE CLEAR DECISION. ONE CLEAN SCREEN.
     ═════════════════════════════════════════════════════════════════════════ */
  const stepNumber = safeStepIndex + 1;
  const totalEstimatedSteps = currentStep === 'usage' ? 5 : stepSequence.length;
  const progressPct = Math.min(100, (stepNumber / totalEstimatedSteps) * 100);
  const stepNumberLabel = String(stepNumber).padStart(2, '0');
  const totalStepLabel = String(totalEstimatedSteps).padStart(2, '0');

  return (
    <div className="bg-[#FFFFFF] min-h-[82vh] flex flex-col justify-between">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-14 flex-1 flex flex-col justify-between">
        <div>
          {/* Top Brand Line */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#D6D6D3] text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#66635E]">
            <span>ALFY HOMES / FABRIC FINDER</span>
            {query.usage && (
              <button
                type="button"
                onClick={handleRestart}
                className="text-[#111111] hover:underline underline-offset-4 cursor-pointer"
              >
                Restart
              </button>
            )}
          </div>

          {/* Minimal Hairline Progress Indicator */}
          <div className="w-full h-[2px] bg-[#EAEAEA] overflow-hidden">
            <div
              className="h-full bg-[#111111] transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Animated Single-Question Viewport */}
          <div key={currentStep} className="animate-finder-step pt-8 sm:pt-12">
            {/* Question Number & Quiet Editable History */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A7957E] tabular-nums">
                Question {stepNumberLabel} / {totalStepLabel}
              </span>
              {summaryTokens.length > 0 && currentStep !== 'usage' && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#66635E]">
                  {summaryTokens.map((tok, i) => (
                    <button
                      key={`${tok.step}-${tok.label}`}
                      type="button"
                      onClick={() => setActiveStep(tok.step)}
                      className={`hover:text-[#111111] cursor-pointer ${
                        tok.step === currentStep
                          ? 'text-[#111111] underline underline-offset-4'
                          : ''
                      }`}
                    >
                      {tok.label}
                      {i < summaryTokens.length - 1 ? ' /' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ── Q1: USAGE ── */}
            {currentStep === 'usage' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98] text-balance">
                  What are you looking for?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Choose the application so we only ask the textile questions that matter.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D6D6D3]">
                  {USAGE_OPTIONS.map((opt) => {
                    const selected = query.usage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectUsage(opt.id)}
                        className={`group text-left border-r border-b border-[#D6D6D3] transition-colors cursor-pointer flex flex-col ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#D6D6D3] bg-[#F6F5F2]">
                          {!failedImages[opt.id] ? (
                            <img
                              src={opt.image}
                              alt={opt.alt}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [opt.id]: true,
                                }))
                              }
                              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                            />
                          ) : null}
                        </div>
                        <div className="p-6 flex items-end justify-between gap-4">
                          <div>
                            <h2 className="font-display font-bold text-xl sm:text-2xl uppercase tracking-[-0.015em]">
                              {opt.title}
                            </h2>
                            <p
                              className={`mt-1 text-xs leading-relaxed ${
                                selected ? 'text-white/80' : 'text-[#4D4B47]'
                              }`}
                            >
                              {opt.subtitle}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── LIGHT UPHOLSTERY FREQUENCY ── */}
            {currentStep === 'usageFrequency' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  How often will this piece be used?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Helps match surface strength and abrasion tolerance.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D6D6D3]">
                  {LIGHT_UPHOLSTERY_FREQUENCIES.map((freq) => {
                    const selected = query.usageFrequency === freq.id;
                    const isOpen = openHelpId === `freq:${freq.id}`;
                    return (
                      <div
                        key={freq.id}
                        className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectUsageFrequency(freq.id)}
                          className="p-6 sm:p-7 text-left cursor-pointer flex-1"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {freq.label}
                            </h2>
                            {selected && <Check className="w-4 h-4 shrink-0" />}
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {freq.detail}
                          </p>
                        </button>
                        <div className="px-6 sm:px-7 pb-4">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId(isOpen ? null : `freq:${freq.id}`)
                            }
                            className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {isOpen ? 'Hide note' : 'What is this?'}
                          </button>
                          {isOpen && (
                            <p
                              className={`mt-2 text-xs leading-relaxed ${
                                selected ? 'text-white/85' : 'text-[#4D4B47]'
                              }`}
                            >
                              {freq.whatIsThis}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── UPHOLSTERY MATERIAL TYPE ── */}
            {currentStep === 'fabricType' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which material appeals to you?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Only upholstery fibres supported in stock are shown below.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedCategories.map((cat) => {
                    const selected = query.fabricCategory === cat.id;
                    const isOpen = openHelpId === cat.id;
                    return (
                      <div
                        key={cat.id}
                        className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectFabricCategory(cat.id)}
                          className="p-6 text-left cursor-pointer flex-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {cat.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {cat.count}
                            </span>
                          </div>
                        </button>
                        <div className="px-6 pb-4">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId(isOpen ? null : cat.id)
                            }
                            className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {isOpen ? 'Hide note' : 'What is this?'}
                          </button>
                          {isOpen && (
                            <p
                              className={`mt-2 text-xs leading-relaxed ${
                                selected ? 'text-white/85' : 'text-[#4D4B47]'
                              }`}
                            >
                              {cat.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectFabricCategory('no-preference')}
                    className={`border-r border-b border-[#D6D6D3] p-6 text-left cursor-pointer transition-colors flex flex-col justify-between ${
                      query.fabricCategory === 'no-preference'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <div>
                      <h2 className="font-display font-bold text-xl uppercase">
                        Not Sure / All Materials
                      </h2>
                      <p className="mt-1.5 text-xs opacity-80">
                        Compare across every upholstery cloth in your shade palette.
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* ── TECHNIQUE / FINISH ── */}
            {currentStep === 'technique' &&
              query.fabricCategory &&
              query.fabricCategory !== 'no-preference' && (
                <div className="mt-5">
                  {(() => {
                    const copy = getCategoryFollowUpCopy(query.fabricCategory);
                    return (
                      <>
                        <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                          {copy.title}
                        </h1>
                        <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                          {copy.subtitle}
                        </p>

                        {query.fabricCategory === 'leather' && (
                          <div className="mt-6 border border-[#D6D6D3] bg-[#F6F5F2] p-4 text-xs text-[#4D4B47]">
                            <button
                              type="button"
                              onClick={() => setShowLeatherNote((v) => !v)}
                              className="font-mono uppercase tracking-[0.12em] text-[#111111] underline underline-offset-4 cursor-pointer"
                            >
                              {showLeatherNote
                                ? 'Hide hide vs PU guide'
                                : 'Genuine Leather vs PU vs PVC — Read note'}
                            </button>
                            {showLeatherNote && (
                              <p className="mt-2 leading-relaxed">
                                {LEATHER_DIFFERENCE_EXPLANATION}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                          {supportedTechniques.map((tech) => {
                            const selected = query.technique === tech.id;
                            const explainKey = `tech:${tech.id}`;
                            const isOpen = openHelpId === explainKey;
                            return (
                              <div
                                key={tech.id}
                                className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                                  selected
                                    ? 'bg-[#111111] text-[#FFFFFF]'
                                    : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleSelectTechnique(tech.id)}
                                  className="p-6 text-left cursor-pointer flex-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <h2 className="font-display font-bold text-xl uppercase">
                                      {tech.label}
                                    </h2>
                                    <span
                                      className={`font-mono text-[11px] tabular-nums ${
                                        selected ? 'text-white/75' : 'text-[#66635E]'
                                      }`}
                                    >
                                      {tech.count}
                                    </span>
                                  </div>
                                </button>
                                {tech.description && (
                                  <div className="px-6 pb-4">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenHelpId(isOpen ? null : explainKey)
                                      }
                                      className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                                        selected ? 'text-white/75' : 'text-[#66635E]'
                                      }`}
                                    >
                                      {isOpen ? 'Hide note' : 'What is this?'}
                                    </button>
                                    {isOpen && (
                                      <p
                                        className={`mt-2 text-xs leading-relaxed ${
                                          selected ? 'text-white/85' : 'text-[#4D4B47]'
                                        }`}
                                      >
                                        {tech.description}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => handleSelectTechnique('no-preference')}
                            className={`border-r border-b border-[#D6D6D3] p-6 text-left cursor-pointer transition-colors ${
                              query.technique === 'no-preference'
                                ? 'bg-[#111111] text-[#FFFFFF]'
                                : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                            }`}
                          >
                            <h2 className="font-display font-bold text-xl uppercase">
                              No Preference
                            </h2>
                            <p className="mt-1.5 text-xs opacity-80">
                              Include all available finishes.
                            </p>
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

            {/* ── CURTAIN LOOK ── */}
            {currentStep === 'curtainLook' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  What kind of curtains suit the room?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Select the aesthetic character of the drape.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedCurtainLooks.map((lk) => {
                    const selected = query.curtainLook === lk.id;
                    return (
                      <button
                        key={lk.id}
                        type="button"
                        onClick={() => handleSelectCurtainLook(lk.id)}
                        className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {lk.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {lk.count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {lk.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectCurtainLook('not-sure')}
                    className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors ${
                      query.curtainLook === 'not-sure'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <h2 className="font-display font-bold text-xl uppercase">
                      No Preference
                    </h2>
                    <p className="mt-1.5 text-xs opacity-80">
                      Compare across every curtain finish.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* ── CURTAIN MATERIAL ── */}
            {currentStep === 'curtainMaterial' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which curtain composition?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Fibre composition governs drape fall and natural texture.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedCurtainMaterials.map((mat) => {
                    const selected = query.curtainMaterial === mat.id;
                    const explainKey = `curtainMat:${mat.id}`;
                    const isOpen = openHelpId === explainKey;
                    return (
                      <div
                        key={mat.id}
                        className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectCurtainMaterial(mat.id)}
                          className="p-6 text-left cursor-pointer flex-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {mat.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {mat.count}
                            </span>
                          </div>
                        </button>
                        <div className="px-6 pb-4">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId(isOpen ? null : explainKey)
                            }
                            className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {isOpen ? 'Hide note' : 'What is this?'}
                          </button>
                          {isOpen && (
                            <p
                              className={`mt-2 text-xs leading-relaxed ${
                                selected ? 'text-white/85' : 'text-[#4D4B47]'
                              }`}
                            >
                              {mat.whatIsThis}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectCurtainMaterial('no-preference')}
                    className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors ${
                      query.curtainMaterial === 'no-preference'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <h2 className="font-display font-bold text-xl uppercase">
                      No Preference
                    </h2>
                    <p className="mt-1.5 text-xs opacity-80">
                      Show all curtain weaves.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* ── CURTAIN LIGHT LEVEL ── */}
            {currentStep === 'curtainLight' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  How much light should pass through?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  From soft sunlit glow to near-total bedroom darkness.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D6D6D3]">
                  {supportedCurtainLights.map((lt) => {
                    const selected = query.curtainLight === lt.id;
                    const explainKey = `curtainLight:${lt.id}`;
                    const isOpen = openHelpId === explainKey;
                    return (
                      <div
                        key={lt.id}
                        className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectCurtainLight(lt.id)}
                          className="p-6 text-left cursor-pointer flex-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {lt.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {lt.count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {lt.detail}
                          </p>
                        </button>
                        <div className="px-6 pb-4">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId(isOpen ? null : explainKey)
                            }
                            className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {isOpen ? 'Hide note' : 'What is this?'}
                          </button>
                          {isOpen && (
                            <p
                              className={`mt-2 text-xs leading-relaxed ${
                                selected ? 'text-white/85' : 'text-[#4D4B47]'
                              }`}
                            >
                              {lt.whatIsThis}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectCurtainLight('no-preference')}
                    className={`sm:col-span-2 p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors ${
                      query.curtainLight === 'no-preference'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <h2 className="font-display font-bold text-lg uppercase">
                      No Preference — Include All Light Levels
                    </h2>
                  </button>
                </div>
              </div>
            )}

            {/* ── SHEER LOOK ── */}
            {currentStep === 'sheerLook' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which sheer aesthetic feels right?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  From crisp smooth voiles to tactile linen-slub and delicate needlework.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedSheerLooks.map((lk) => {
                    const selected = query.sheerLook === lk.id;
                    return (
                      <button
                        key={lk.id}
                        type="button"
                        onClick={() => handleSelectSheerLook(lk.id)}
                        className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {lk.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {lk.count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {lk.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectSheerLook('not-sure')}
                    className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors ${
                      query.sheerLook === 'not-sure'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <h2 className="font-display font-bold text-xl uppercase">
                      No Preference
                    </h2>
                  </button>
                </div>
              </div>
            )}

            {/* ── SHEER FABRIC TYPE ── */}
            {currentStep === 'sheerType' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which sheer weave construction?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Backed directly by our wide-width sheer bolts.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedSheerTypes.map((st) => {
                    const selected = query.sheerType === st.id;
                    const explainKey = `sheerType:${st.id}`;
                    const isOpen = openHelpId === explainKey;
                    return (
                      <div
                        key={st.id}
                        className={`border-r border-b border-[#D6D6D3] transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSheerType(st.id)}
                          className="p-6 text-left cursor-pointer flex-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {st.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {st.count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {st.detail}
                          </p>
                        </button>
                        <div className="px-6 pb-4">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId(isOpen ? null : explainKey)
                            }
                            className={`text-[11px] font-mono underline underline-offset-4 cursor-pointer ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {isOpen ? 'Hide note' : 'What is this?'}
                          </button>
                          {isOpen && (
                            <p
                              className={`mt-2 text-xs leading-relaxed ${
                                selected ? 'text-white/85' : 'text-[#4D4B47]'
                              }`}
                            >
                              {st.whatIsThis}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleSelectSheerType('no-preference')}
                    className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors ${
                      query.sheerType === 'no-preference'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <h2 className="font-display font-bold text-xl uppercase">
                      No Preference
                    </h2>
                  </button>
                </div>
              </div>
            )}

            {/* ── SHEER LIGHT & PRIVACY ── */}
            {currentStep === 'sheerLight' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  How much daytime screening do you need?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Only higher-density sheers verified for denser screening appear under added privacy.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedSheerLights.map((lt) => {
                    const selected = query.sheerLight === lt.id;
                    return (
                      <button
                        key={lt.id}
                        type="button"
                        onClick={() => handleSelectSheerLight(lt.id)}
                        className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-lg uppercase">
                              {lt.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                selected ? 'text-white/75' : 'text-[#66635E]'
                              }`}
                            >
                              {lt.count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {lt.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── PATTERN (MULTI-SELECT) ── */}
            {currentStep === 'pattern' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which pattern or design language?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Select one or more patterns, or continue with any pattern.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedPatterns.map((pat) => {
                    const selected = (query.patterns ?? []).includes(pat.id);
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => togglePattern(pat.id)}
                        className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex items-center justify-between gap-4 ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div>
                          <h2 className="font-display font-bold text-lg uppercase">
                            {pat.label}
                          </h2>
                          <p
                            className={`mt-1 font-mono text-[11px] tabular-nums ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {pat.count} {pat.count === 1 ? 'cloth' : 'cloths'}
                          </p>
                        </div>
                        <span
                          className={`w-5 h-5 border flex items-center justify-center shrink-0 ${
                            selected ? 'border-white bg-white text-[#111111]' : 'border-[#D6D6D3]'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── COLOURS (MULTI-SELECT) ── */}
            {currentStep === 'colours' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which colour tones suit your room?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Only stocked shades matching your specification appear below.
                </p>

                <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-[#D6D6D3]">
                  {supportedColours.map((col) => {
                    const selected = (query.colours ?? []).includes(col.id);
                    const isMulticolour = col.swatch.startsWith('linear-gradient');
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => toggleColour(col.id)}
                        className={`p-5 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex items-center gap-3.5 ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-7 h-7 shrink-0 border ${
                            selected ? 'border-white/50' : 'border-black/20'
                          }`}
                          style={
                            isMulticolour
                              ? { backgroundImage: col.swatch }
                              : { backgroundColor: col.swatch }
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display font-bold text-sm uppercase truncate">
                            {col.label}
                          </p>
                          <p
                            className={`font-mono text-[10.5px] tabular-nums mt-0.5 ${
                              selected ? 'text-white/75' : 'text-[#66635E]'
                            }`}
                          >
                            {col.count}
                          </p>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── BUDGET PER METRE ── */}
            {currentStep === 'budget' && (
              <div className="mt-5">
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.65rem)] text-[#111111] uppercase tracking-[-0.03em] leading-[0.98]">
                  Approximate budget per metre?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4D4B47] max-w-xl">
                  Only price tiers available for your selected criteria are displayed.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D6D6D3]">
                  {supportedBudgets.pricedBrackets.map((b) => {
                    const selected = query.budget === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBudget(b.id)}
                        className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex flex-col justify-between ${
                          selected
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
                        }`}
                      >
                        <div>
                          <h2 className="font-display font-bold text-xl uppercase">
                            {b.label}
                          </h2>
                          <p
                            className={`mt-1.5 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4D4B47]'
                            }`}
                          >
                            {b.detail}
                          </p>
                        </div>
                        <span
                          className={`mt-4 font-mono text-[11px] tabular-nums ${
                            selected ? 'text-white/75' : 'text-[#66635E]'
                          }`}
                        >
                          {b.count} {b.count === 1 ? 'fabric' : 'fabrics'}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      handleSelectBudget(supportedBudgets.flexibleBracket.id)
                    }
                    className={`p-6 border-r border-b border-[#D6D6D3] text-left cursor-pointer transition-colors flex flex-col justify-between ${
                      query.budget === 'flexible' || query.budget === 'not-sure'
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'bg-[#F6F5F2] hover:bg-[#EAE8E3] text-[#111111]'
                    }`}
                  >
                    <div>
                      <h2 className="font-display font-bold text-xl uppercase">
                        {supportedBudgets.flexibleBracket.label}
                      </h2>
                      <p className="mt-1.5 text-xs opacity-80">
                        {supportedBudgets.flexibleBracket.detail}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Persistent Navigation Bar: Back & Continue */}
        <div className="mt-12 pt-6 border-t border-[#D6D6D3] flex items-center justify-between gap-4">
          {safeStepIndex > 0 ? (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 border border-[#D6D6D3] hover:border-[#111111] bg-[#FFFFFF] px-5 py-3 text-[11px] font-mono uppercase tracking-[0.14em] text-[#111111] cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#66635E]">
              Select one application above
            </span>
          )}

          {currentStep !== 'usage' && (
            <button
              type="button"
              onClick={handleContinueAction}
              className="inline-flex items-center gap-2.5 bg-[#111111] hover:bg-[#000000] text-[#FFFFFF] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] cursor-pointer transition-colors"
            >
              <span>
                {currentStep === 'budget' ? 'See Fabrics' : 'Continue'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
