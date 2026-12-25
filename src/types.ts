export type MaterialType =
  | 'velvet'
  | 'cotton'
  | 'linen'
  | 'polyester'
  | 'blend'
  | 'sheer'
  | 'boucle'
  | 'chenille'
  | 'jacquard'
  | 'leather'
  | 'suede';

export type OpacityLevel = 'sheer' | 'light-filtering' | 'dimout' | 'blackout';

export type UseType = 'curtains' | 'upholstery' | 'both';

export type ColourFamily =
  | 'ivory'
  | 'neutral'
  | 'grey'
  | 'blue'
  | 'green'
  | 'earth'
  | 'rose'
  | 'gold';

export type FinderColourBucket =
  | 'white-ivory'
  | 'beige-cream'
  | 'brown'
  | 'grey'
  | 'black'
  | 'blue'
  | 'green'
  | 'yellow-gold'
  | 'pink'
  | 'red'
  | 'orange'
  | 'multicolour'
  | 'other';

export type FinderUsageId =
  | 'curtains'
  | 'sheers'
  | 'upholstery'
  | 'light-upholstery';

export type FabricCategoryId =
  | 'linen'
  | 'leather'
  | 'boucle'
  | 'velvet'
  | 'suede'
  | 'chenille'
  | 'jacquard'
  | 'cotton'
  | 'blend'
  | 'polyester'
  | 'sheer'
  | string;

export type TechniqueId =
  | 'plain'
  | 'printed'
  | 'embroidered'
  | 'jacquard'
  | 'textured'
  | 'embossed'
  | 'multi-tone'
  | 'genuine'
  | 'pu-synthetic'
  | 'textured-leather'
  | 'patterned'
  | string;

export type PatternId =
  | 'plain'
  | 'floral'
  | 'stripes'
  | 'checks'
  | 'geometric'
  | 'abstract'
  | 'ikat'
  | 'bukhara'
  | 'indian-traditional'
  | 'paisley'
  | 'damask'
  | 'botanical'
  | 'ethnic'
  | 'block-print'
  | 'contemporary'
  | string;

export type CurtainLookId =
  | 'plain-elegant'
  | 'rich-textured'
  | 'printed'
  | 'embroidered'
  | 'textured'
  | 'traditional'
  | 'modern'
  | 'not-sure';

export type CurtainMaterialId =
  | 'linen'
  | 'cotton'
  | 'polyester'
  | 'blend'
  | 'velvet'
  | 'jacquard'
  | 'no-preference';

export type SheerLookId =
  | 'plain-minimal'
  | 'soft-textured'
  | 'embroidered'
  | 'patterned'
  | 'elegant-decorative'
  | 'not-sure';

export type SheerTypeId =
  | 'voile'
  | 'linen-look'
  | 'polyester-sheer'
  | 'organza'
  | 'no-preference';

export type LightUpholsteryFrequencyId =
  | 'occasionally'
  | 'regularly'
  | 'mostly-decorative'
  | 'not-sure';

export type WeavePattern =
  | 'linen-slub'
  | 'velvet'
  | 'sheer-voile'
  | 'herringbone'
  | 'boucle'
  | 'twill'
  | 'jacquard'
  | 'stripe'
  | 'check'
  | 'botanical'
  | 'chenille'
  | 'satin'
  | 'canvas'
  | 'ikat'
  | 'basketweave';

export type DrapeStyle = 'airy' | 'fluid' | 'tailored' | 'structured';

export type StockStatus = 'in-stock' | 'low-stock' | 'made-to-order' | 'unavailable';

export type SpaceRoom = 'living' | 'bedroom' | 'dining' | 'study' | 'balcony';

export const PRESET_PROJECT_ROOMS = [
  'Living Room',
  'Bedroom',
  'Dining Room',
  "Kids' Room",
  'Other',
] as const;

export const SELECT_LATER_ROOM = 'Select Later';

export interface FabricVariant {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
  colourFamily: ColourFamily;
  finderColour?: FinderColourBucket;
  stockMetres: number;
}

export interface Fabric {
  id: string;
  sku: string;
  name: string;
  tagline: string;
  pricePerMetre: number; // INR ₹
  widthCm: number;
  gsm: number;
  composition: string;
  material: MaterialType;
  opacity: OpacityLevel;
  use: UseType;
  colourFamily: ColourFamily;
  weave: WeavePattern;
  drapeStyle: DrapeStyle;
  easyCare: boolean;
  martindale?: number;
  stockStatus: StockStatus;
  featuredRibbon?: boolean;
  rooms: SpaceRoom[];
  careNote: string;
  description: string;
  variants: FabricVariant[];
  // Structured Fabric Finder & Admin taxonomy fields
  fabricCategory?: FabricCategoryId;
  technique?: TechniqueId;
  pattern?: PatternId;
  applications?: FinderUsageId[];
  usageIntensity?: 'heavy-regular' | 'light-decorative' | 'drapery';
  sheerPrivacyVerified?: boolean;
  available?: boolean;
  swatchAvailable?: boolean;
  sellingUnit?: 'metre' | 'yard' | 'piece';
  collectionName?: string;
  photoUrl?: string;
  lifestylePhotoUrl?: string;
  finderTags?: string[];
  petFriendly?: boolean;
  stainResistant?: boolean;
  ikatTechnique?: 'yarn-dyed' | 'printed' | 'unknown';
  decoration?: string;
  patternRepeat?: string;
  descriptionDraft?: string;
  descriptionApproved?: boolean;
  isSample?: boolean;
  /** Non-sheer curtain fabrics: whether lining options are enabled (default true when undefined) */
  liningAllowed?: boolean;
}

export const MAX_FABRIC_PHOTOS = 8;

export interface FabricPhoto {
  id: string;
  url: string;
  sortOrder: number;
  isMain: boolean;
  variantId?: string;
  isIllustrative?: boolean;
  caption?: string;
  createdAt?: string;
}

// Editable Admin Taxonomy Configuration
export interface TaxonomyFabricType {
  id: FabricCategoryId;
  label: string;
  explanation: string;
  photoUrl?: string;
  enabled: boolean;
}

export interface TaxonomyTechnique {
  id: TechniqueId;
  label: string;
  categories: FabricCategoryId[];
  asksPattern: boolean;
  description?: string;
}

export interface TaxonomyPattern {
  id: PatternId;
  label: string;
  techniques: TechniqueId[];
  description?: string;
}

export interface TaxonomyColour {
  id: FinderColourBucket | string;
  label: string;
  swatch: string;
  accentSwatch?: string;
}

export interface TaxonomyConfig {
  fabricTypes: TaxonomyFabricType[];
  techniques: TaxonomyTechnique[];
  patterns: TaxonomyPattern[];
  colours: TaxonomyColour[];
}

export interface HeroEditorialImages {
  curtains?: string;
  sheers?: string;
  upholstery?: string;
  'light-upholstery'?: string;
}

export interface CoverObjectItem {
  id: string;
  label: string;
  craft: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  fallbackSrc?: string;
  storagePath?: string;
}

export type CurtainLiningChoice = 'none' | 'semi-blackout' | 'blackout-100';

export interface LiningOptionConfig {
  enabled: boolean;
  pricePerMetre: number;
  widthCm: number;
  stitchingCharge: number;
}

export interface LiningConfig {
  available: boolean;
  'semi-blackout': LiningOptionConfig;
  'blackout-100': LiningOptionConfig;
}

export interface HeroConfig {
  eyebrow: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  featuredLabel: string;
  featuredFabricId: string;
  featuredCaption: string;
  heroImageUrl: string;
  heroSlideImages?: string[];
  editorialImages?: HeroEditorialImages;
  coverObjects?: CoverObjectItem[];
  wideCurtainMultiplier?: number;
  liningConfig?: LiningConfig;
  updatedAt?: string;
}

export type CartItemMode = 'curtains' | 'sheers' | 'upholstery' | 'swatch';
export type SavedItemCategory = 'curtains' | 'sheers' | 'upholstery' | 'light-upholstery';
export type SavedItemIntent = 'order' | 'swatch';
export type SwatchDeliveryMethod = 'bring-to-visit' | 'deliver';

export interface CartItem {
  id: string;
  room: string;
  fabricId: string;
  fabricName: string;
  fabricSku?: string;
  variantId: string;
  variantName: string;
  variantHex: string;
  variantAccentHex: string;
  weave: WeavePattern;
  opacity: OpacityLevel;
  photoUrl?: string;
  pricePerMetre: number;
  mode: CartItemMode;
  category?: SavedItemCategory;
  intent?: SavedItemIntent; // defaults to 'order' (or 'swatch' for legacy mode === 'swatch')
  measurementNeeded?: boolean; // for order items waiting on measurements
  metres: number; // 0 for swatch only
  liningChoice?: CurtainLiningChoice;
  liningMetres?: number | null;
  liningPricePerMetre?: number;
  liningWidthCm?: number;
  liningStitchingCharge?: number;
  note?: string;
  addedAt: string;
}

// ============================================================================
// Staff RBAC, Customer Requests Inbox, Swatch Dispatch, Consultancy & Orders
// ============================================================================

export type StaffRole = 'ADMIN' | 'STAFF';

export interface StaffMember {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  active: boolean;
  canViewAllRequests: boolean;
  canUpdateCatalogue: boolean;
  canManageSwatches: boolean;
  inviteId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  active: boolean;
  canViewAllRequests: boolean;
  canUpdateCatalogue: boolean;
  canManageSwatches: boolean;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export type CustomerRequestCategory =
  | 'Fabric enquiry'
  | 'Swatch request'
  | 'Product enquiry'
  | 'Curtain enquiry'
  | 'Sheer enquiry'
  | 'Upholstery enquiry'
  | 'Custom requirement'
  | 'General enquiry'
  | 'At-Home Swatch Consultation'
  | 'Measurement Visit'
  | 'Combined Consultation'
  | 'Order placed';

export type CustomerRequestStatus =
  | 'New'
  | 'Contacted'
  | 'In progress'
  | 'Waiting for customer'
  | 'Swatch requested'
  | 'Swatch dispatched'
  | 'Quotation sent'
  | 'Completed'
  | 'Cancelled';

export type RequestPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type PreferredContactMethod = 'Phone' | 'WhatsApp' | 'Email';

export interface CustomerRequest {
  id: string;
  requestCode: string;
  category: CustomerRequestCategory;
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress?: string;
  preferredContactMethod: PreferredContactMethod;
  fabricId?: string;
  fabricName?: string;
  fabricSku?: string;
  variantName?: string;
  fabricPhotoUrl?: string;
  preferredColour?: string;
  budget?: string;
  requiredQuantity?: string;
  intendedApplication?: string;
  message?: string;
  finderSummary?: Record<string, string | string[]>;
  linkedSwatchId?: string;
  linkedBookingId?: string;
  linkedOrderId?: string;
  measurementNeeded?: boolean;
  swatchDeliveryMethod?: SwatchDeliveryMethod;
  status: CustomerRequestStatus;
  priority: RequestPriority;
  assignedStaffUid: string;
  assignedStaffName: string;
  followUpDate?: string;
  quotedAmount?: number;
  quotationNote?: string;
  swatchCourierRef?: string;
  swatchDispatchStatus?: string;
  clientSubmitId?: string;
  createdAt: string;
  updatedAt: string;
}

export type InternalEntryType = 'note' | 'contact' | 'history' | 'quote';

export interface RequestInternalEntry {
  id: string;
  entryType: InternalEntryType;
  authorUid: string;
  authorName: string;
  summary: string;
  contactChannel?: string;
  outcome?: string;
  statusFrom?: string;
  statusTo?: string;
  createdAt: string;
}

export type SwatchStatus =
  | 'New'
  | 'Confirmed'
  | 'Payment pending'
  | 'Preparing'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export type SwatchPaymentStatus = 'Complimentary' | 'Pending' | 'Paid';

export interface SwatchRequestItem {
  fabricId: string;
  fabricName: string;
  variantName: string;
  consideredMetres: number;
  room: string;
}

export interface SwatchRequest {
  id: string;
  reference: string;
  linkedRequestId?: string;
  linkedBookingId?: string;
  swatchDeliveryMethod?: SwatchDeliveryMethod;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  items: SwatchRequestItem[];
  totalConsideredMetres: number;
  swatchCount?: number;
  notes?: string;
  paymentStatus: SwatchPaymentStatus;
  status: SwatchStatus;
  courierRef?: string;
  trackingInfo?: string;
  assignedStaffUid: string;
  assignedStaffName: string;
  staffNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'New' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface BookingRoomEntry {
  id: string;
  name: string;
  detail: string;
}

export interface MeasurementBooking {
  id: string;
  reference: string;
  linkedRequestId?: string;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  preferredDate: string;
  timeSlot: string;
  rooms: BookingRoomEntry[];
  chosenFabrics?: SwatchRequestItem[];
  notes?: string;
  staffNote?: string;
  assignedTo?: string;
  quotedAmount?: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Consultancy Page + Room-Wise Booking + Real Slot Availability + Orders
// ============================================================================

export type ConsultancyServiceType = 'swatch' | 'measurement' | 'combined';

export type ConsultancyStatus =
  | 'New'
  | 'Confirmed'
  | 'Staff Assigned'
  | 'Visit Scheduled'
  | 'Visit Completed'
  | 'Reschedule Requested'
  | 'Cancelled';

export type MeasurementServiceType =
  | 'Curtain Measurements'
  | 'Sheer Measurements'
  | 'Sofa Measurements'
  | 'Chair Measurements'
  | 'Other Furniture Measurements'
  | 'Multiple Requirements';

export interface ConsultancySwatchSelection {
  fabricId: string;
  fabricName: string;
  fabricSku?: string;
  variantName: string;
  room: string;
  photoUrl?: string;
  variantHex?: string;
}

export interface ConsultancyRoomSpec {
  id: string;
  roomName: string;
  serviceNeeded: string;
  details: string;
  swatchFabricIds?: string[];
  recordedMeasurements?: string;
  referenceNote?: string;
  referencePhotoName?: string;
}

export interface ConsultancyRescheduleRequest {
  requestedDate: string;
  requestedSlot: string;
  reason?: string;
  requestedAt: string;
}

export interface ConsultancyBooking {
  id: string;
  bookingCode: string; // e.g., CON-4821
  linkedRequestId: string;
  customerUid: string; // '' if booked as guest, Auth UID if signed in
  serviceType: ConsultancyServiceType;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  pinCode: string;
  preferredDate: string;
  timeSlot: string;
  slotId: string;
  rooms: ConsultancyRoomSpec[];
  selectedFabrics: ConsultancySwatchSelection[];
  measurementServiceType?: MeasurementServiceType;
  measurementFollowUp?: Record<string, string>;
  notes?: string;
  rescheduleRequest?: ConsultancyRescheduleRequest;
  cancelReason?: string;
  outcomeSummary?: string;
  swatchesTakenSummary?: string;
  assignedStaffUid: string;
  assignedStaffName: string;
  status: ConsultancyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultancyAvailabilityConfig {
  serviceAreaLabel: string;
  pinRangeStart: string; // e.g. '400001'
  pinRangeEnd: string;   // e.g. '400710'
  extraPinCodes: string[];
  blockedPinCodes: string[];
  activeWeekdays: number[]; // 0=Sun..6=Sat
  timeSlots: string[];
  defaultSlotCapacity: number;
  blockedDates: string[]; // YYYY-MM-DD
  updatedAt: string;
}

export interface BookedSlotDoc {
  id: string;
  date: string;
  timeSlot: string;
  bookedCount: number;
  capacity: number;
  blockedByStaff: boolean;
  updatedAt: string;
}

export type OrderStatus =
  | 'Placed'
  | 'Confirmed'
  | 'In Preparation'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export interface OrderRoomGroup {
  roomName: string;
  roomSubtotal: number;
  items: {
    fabricId: string;
    fabricName: string;
    fabricSku?: string;
    variantName: string;
    mode: CartItemMode;
    category?: SavedItemCategory;
    measurementNeeded?: boolean;
    metres: number;
    pricePerMetre: number;
    liningChoice?: CurtainLiningChoice;
    liningMetres?: number | null;
    liningPricePerMetre?: number;
    liningWidthCm?: number;
    liningStitchingCharge?: number;
    note?: string;
  }[];
}

export interface OrderLineItem {
  fabricId: string;
  fabricName: string;
  fabricSku?: string;
  variantId: string;
  variantName: string;
  mode: CartItemMode;
  category?: SavedItemCategory;
  measurementNeeded?: boolean;
  metres: number;
  pricePerMetre: number;
  liningChoice?: CurtainLiningChoice;
  liningMetres?: number | null;
  liningPricePerMetre?: number;
  liningWidthCm?: number;
  liningStitchingCharge?: number;
  room: string;
  note?: string;
}

export interface FabricOrder {
  id: string;
  orderCode: string; // e.g., ORD-3912
  linkedRequestId: string;
  linkedBookingId?: string;
  customerUid: string;
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  pinCode: string;
  preferredContactMethod: PreferredContactMethod;
  roomsSummary: OrderRoomGroup[];
  items: OrderLineItem[];
  subtotal: number;
  measurementNeeded?: boolean;
  measurementsCompleted?: boolean;
  notes?: string;
  status: OrderStatus;
  assignedStaffUid: string;
  assignedStaffName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FabricOverride {
  name?: string;
  sku?: string;
  tagline?: string;
  description?: string;
  composition?: string;
  widthCm?: number;
  gsm?: number;
  careNote?: string;
  material?: MaterialType;
  opacity?: OpacityLevel;
  use?: UseType;
  weave?: WeavePattern;
  easyCare?: boolean;
  martindale?: number;
  variants?: FabricVariant[];
  pricePerMetre?: number;
  sellingUnit?: 'metre' | 'yard' | 'piece';
  variantStock?: Record<string, number>;
  available?: boolean;
  swatchAvailable?: boolean;
  collectionName?: string;
  fabricCategory?: FabricCategoryId;
  technique?: TechniqueId;
  pattern?: PatternId;
  applications?: FinderUsageId[];
  usageIntensity?: 'heavy-regular' | 'light-decorative' | 'drapery';
  photoUrl?: string;
  lifestylePhotoUrl?: string;
  sheerPrivacyVerified?: boolean;
  finderTags?: string[];
  patternRepeat?: string;
  descriptionDraft?: string;
  descriptionApproved?: boolean;
  liningAllowed?: boolean;
}

export interface CustomerAccount {
  id: string;
  name: string;
  mobile: string; // normalized 10-digit string
  saltHex: string;
  passwordHashHex: string;
  iterations: number;
  createdAt: string;
}

export interface CustomerSession {
  accountId: string;
  uid?: string;
  email?: string;
  name: string;
  mobile: string;
  signedInAt: string;
}

export interface ContactDetails {
  name: string;
  phone: string;
  email?: string;
  pinCode?: string;
  address: string;
}

export type PageRoute =
  | 'cover'
  | 'home'
  | 'collection'
  | 'fabric'
  | 'finder'
  | 'collections'
  | 'for-your-home'
  | 'about'
  | 'faqs'
  | 'policies'
  | 'wishlist'
  | 'calculator'
  | 'cart'
  | 'booking'
  | 'account'
  | 'staff';

export interface CollectionFilters {
  search: string;
  colourFamily: ColourFamily | 'all';
  material: MaterialType | 'all';
  usage: FinderUsageId | 'all';
  pattern?: PatternId | 'all';
  technique?: TechniqueId | 'all';
  weave?: WeavePattern | 'all';
  priceRange?: 'all' | 'under-800' | '800-1500' | '1500-2200' | 'above-2200';
  widthTier?: 'all' | 'standard' | 'wide';
  performance?:
    | 'all'
    | 'easy-care'
    | 'blackout'
    | 'high-martindale'
    | 'pet-friendly'
    | 'stain-resistant';
  collectionTag?: string | 'all';
}

export const MEDIA_ASSETS = {
  logo: '/assets/aistudio/image_d45d07c8.png',
  coverPhoto: '/src/assets/images/cover_mumbai_drapes_1796625330317.jpg',
  heroPhoto: '/src/assets/images/hero_showroom_textiles_1796625331580.jpg',
  heroArchitecturalChair: '/src/assets/images/hero_architectural_chair_1797750203471.jpg',
  sheerArchitecturalDrape: '/src/assets/images/sheer_architectural_drape_1797750204220.jpg',
  suedeChenilleLeatherStudy: '/src/assets/images/suede_chenille_leather_study_1797750204210.jpg',
  editorialGalleryVelvet: '/src/assets/images/editorial_gallery_velvet_1797750205430.jpg',
  spaceLiving: '/src/assets/images/space_living_room_1796625332484.jpg',
  spaceBedroom: '/src/assets/images/space_bedroom_1796625333642.jpg',
  spaceDining: '/src/assets/images/space_dining_room_1796625335090.jpg',
  spaceUpholstery: '/src/assets/images/space_upholstery_lounge_1796625336050.jpg',
  swatchConsultPhoto: '/src/assets/images/consultancy_swatch_tray_1797747410351.jpg',
  linenBoucleMacro: '/src/assets/images/fabric_linen_boucle_macro_1797747408577.jpg',
  velvetJacquardMacro: '/src/assets/images/fabric_velvet_jacquard_macro_1797747410970.jpg',
  quietLuxuryCollection: '/src/assets/images/collection_quiet_luxury_edit_1797747410543.jpg',
  flowingLinenDrape: '/src/assets/images/flowing_linen_drape_1797750857494.jpg',
  sculpturalVelvetFolds: '/src/assets/images/sculptural_velvet_folds_1797750858124.jpg',
  embroideredChenilleLoom: '/src/assets/images/embroidered_chenille_loom_1797750856613.jpg',
  render3dLuxurySofa: '/src/assets/images/render_3d_luxury_sofa_1797751392571.jpg',
  render3dUpholsteredBed: '/src/assets/images/render_3d_upholstered_bed_1797751392541.jpg',
  render3dAccentChair: '/src/assets/images/render_3d_accent_chair_1797751393148.jpg',
  render3dCurtainsSheer: '/src/assets/images/render_3d_curtains_sheer_1797751394134.jpg',
  render3dFabricRolls: '/src/assets/images/render_3d_fabric_rolls_1797751393994.jpg',
  render3dCushionsSwatches: '/src/assets/images/render_3d_cushions_swatches_1797751395680.jpg',
  cutoutLuxurySofa: '/src/assets/images/cutout_luxury_sofa_transparent.webp',
  cutoutSofaEmeraldVelvet: '/src/assets/images/cutout_sofa_emerald_velvet.webp',
  cutoutSofaIvoryLinen: '/src/assets/images/cutout_sofa_ivory_linen.webp',
  cutoutSofaCognacSuede: '/src/assets/images/cutout_sofa_cognac_suede.webp',
  cutoutSofaIndigoChenille: '/src/assets/images/cutout_sofa_indigo_chenille.webp',
  cutoutCurtainPair: '/src/assets/images/cutout_curtain_pair_transparent.webp',
  cutoutVelvetDrape: '/src/assets/images/cutout_velvet_drape_transparent.webp',
  cutoutAccentChair: '/src/assets/images/cutout_accent_chair_transparent.webp',
  cutoutCushionsRolls: '/src/assets/images/cutout_cushions_rolls_transparent.webp',
} as const;
