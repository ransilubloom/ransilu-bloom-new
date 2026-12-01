export type Lang = 'si' | 'en';
export type Bi = { si: string; en: string };

// Price mode and availability are SEPARATE fields (Blueprint V3 §8).
export type PriceMode = 'PRICE_SET' | 'ASK_FOR_PRICE' | 'PRICE_MAY_CHANGE';
export type Availability = 'AVAILABLE' | 'OUT_OF_STOCK';

export type Visibility = 'published' | 'draft' | 'hidden' | 'archived';
export type ProductImage = { src: string; alt: Bi };

export type SizeKey = 'small' | 'medium' | 'large';
// One size option of a product: its own price (never 0 when unknown) and availability, plus a short note such as "12 roses".
export type SizeOption = { size: SizeKey; priceMode: PriceMode; priceLkr: number | null; availability: Availability; note: Bi };

export type Product = {
  code: string;            // permanent, never reused
  slug: string;
  name: Bi;
  description: Bi;
  category: Bi;            // main category name (derived from categorySlug)
  categorySlug: string;
  extraCategorySlugs: string[]; occasionSlugs: string[]; flowerTypeSlugs: string[]; colorSlugs: string[];
  sizes: SizeOption[];     // empty = the single price/availability below apply
  photoSize: SizeKey | null; // which size the (single) photo shows
  featured: boolean;
  isSample?: boolean;      // development-only sample items; never present in the production catalogue
  priceMode: PriceMode;
  priceLkr: number | null; // integer LKR, null unless PRICE_SET
  availability: Availability;
  builderEligible: boolean;
  visibility: Visibility;     // only 'published' is public (Blueprint V3 §8)
  images?: ProductImage[];    // owner adds real photos later; placeholder shown if empty
};

export type WrapOption = {
  id: string;
  label: Bi;
  priceLkr: number | null; // null = "ask" (owner has not set a price)
};

export type Selection = Record<string, number>; // product code -> quantity

export type TaxItem = { slug: string; name: Bi; sortOrder: number; image?: ProductImage };   // image: optional owner photo for a main category (else the site shows a branded colour card)
// Owner-editable site content (T5). Every optional text exists in BOTH languages or not at all; empty = not shown / built-in text is used.
export type BiOrNull = Bi | null;
export type SocialLinks = { instagram: string | null; tiktok: string | null; youtube: string | null; telegram: string | null; x: string | null; linkedin: string | null; pinterest: string | null; googleBusiness: string | null };   // https links; empty ones are hidden
export type SiteSettings = {
  whatsappDigits: string; hotline: string | null; email: string | null; facebookUrl: string | null;
  social: SocialLinks;
  // optional business details (Blueprint V3 section 2: never invented; shown only when the owner fills them in)
  address: BiOrNull; openingHours: BiOrNull; deliveryAreas: BiOrNull; mapUrl: string | null;
};
/** Home page content. null = the built-in text is used. */
export type HomeContent = {
  heroEyebrow: BiOrNull; heroTitle: BiOrNull; heroHighlight: BiOrNull; heroText: BiOrNull;
  bannerText: BiOrNull;               // one short notice line above the page (e.g. holiday hours); null = no banner
  featuredHeading: BiOrNull; featuredCount: number;   // how many featured products the home page shows (0 hides the section)
};
/** Bouquet Customization Lite rules. Defaults equal the values that were fixed in the code before T5. */
export type BuilderSettings = {
  minItems: number; maxItems: number; maxPerItem: number; noteMaxLength: number;
  cardMessageEnabled: boolean; cardMessageMaxLength: number;   // optional greeting-card text, added to the WhatsApp inquiry
  estimateNote: BiOrNull;             // replaces the small text under the estimate
  inquiryDisclaimer: BiOrNull;        // replaces the last line of the WhatsApp inquiry (must stay an inquiry, never an order)
};

/** An old product slug and the slug of the published product it now points to. */
export type SlugRedirect = { from: string; to: string };

/** The public snapshot: published products + the active reference lists. Produced by the admin server, consumed at site build time. */
export type Catalog = {
  version: 1; generatedAt: string;
  products: Product[];
  categories: TaxItem[]; occasions: TaxItem[]; flowerTypes: TaxItem[]; colors: TaxItem[];
  wrapOptions: WrapOption[];
  settings: SiteSettings;
  home: HomeContent;
  builder: BuilderSettings;
  /** Old product addresses that now lead to a product that is still public (T7, X8). Older snapshots without this field = none. */
  slugRedirects: SlugRedirect[];
};
