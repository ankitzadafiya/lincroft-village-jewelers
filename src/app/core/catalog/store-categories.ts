/** Official storefront categories — slugs and names must match the API. */
export interface StoreCategoryDef {
  slug: string;
  name: string;
  /** Shorter header/footer label — also the page heading (plural reads naturally). */
  navLabel: string;
  /** Search-friendly page title (what people type into Google). */
  seoTitle: string;
  /** Fallback meta description when the category has none in admin. */
  seoDescription: string;
}

export const STORE_TOP_CATEGORIES: StoreCategoryDef[] = [
  {
    slug: 'ring', name: 'Ring', navLabel: 'Rings',
    seoTitle: 'Diamond Rings, Engagement Rings & Wedding Bands in Lincroft, NJ',
    seoDescription: 'Lab-grown and natural diamond engagement rings, wedding bands and fashion rings at Lincroft Village Jewelers in Lincroft, New Jersey. Custom sizing and design.'
  },
  {
    slug: 'earring', name: 'Earring', navLabel: 'Earrings',
    seoTitle: 'Diamond Earrings & Stud Earrings in Lincroft, NJ',
    seoDescription: 'Lab-grown and natural diamond stud, hoop and drop earrings at Lincroft Village Jewelers in Lincroft, New Jersey.'
  },
  {
    slug: 'pendant', name: 'Pendant', navLabel: 'Pendants',
    seoTitle: 'Diamond Pendants & Cross Pendants in Lincroft, NJ',
    seoDescription: 'Lab-grown and natural diamond pendants — crosses, hearts, circles and solitaires — at Lincroft Village Jewelers in Lincroft, New Jersey.'
  },
  {
    slug: 'necklace', name: 'Necklace', navLabel: 'Necklaces',
    seoTitle: 'Diamond Necklaces & Tennis Necklaces in Lincroft, NJ',
    seoDescription: 'Lab-grown and natural diamond necklaces, including tennis necklaces, at Lincroft Village Jewelers in Lincroft, New Jersey.'
  },
  {
    slug: 'bracelet', name: 'Bracelet', navLabel: 'Bracelets',
    seoTitle: 'Diamond Tennis Bracelets & Bracelets in Lincroft, NJ',
    seoDescription: 'Lab-grown and natural diamond tennis bracelets and everyday bracelets at Lincroft Village Jewelers in Lincroft, New Jersey.'
  },
  {
    slug: 'silver-jewelry-with-24k-gold-plating',
    name: 'Silver Jewelry with 24K Gold Plating',
    navLabel: 'Silver + 24K Gold',
    seoTitle: 'Silver Jewelry with 24K Gold Plating in Lincroft, NJ',
    seoDescription: 'Sterling silver rings, earrings, pendants and bracelets finished in 24K gold plating at Lincroft Village Jewelers in Lincroft, New Jersey.'
  }
];

/** Old USA bookmarks → current API slugs. */
export const LEGACY_CATEGORY_REDIRECTS: { from: string; to: string }[] = [
  { from: 'rings', to: '/ring' },
  { from: 'earrings', to: '/earring' },
  { from: 'pendants', to: '/pendant' },
  { from: 'necklaces', to: '/necklace' },
  { from: 'bracelets', to: '/bracelet' },
  { from: 'silver-gold-plating', to: '/silver-jewelry-with-24k-gold-plating' },
  { from: 'engagement-rings', to: '/ring' },
  { from: 'wedding-bands', to: '/ring' },
  { from: 'watches', to: '/silver-jewelry-with-24k-gold-plating' }
];
