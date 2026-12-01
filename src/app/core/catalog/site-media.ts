import { DEMO_VIDEO, IMG } from '../mock/image-catalog';

/**
 * Every storefront photo / video the owner can change from Admin → Site images.
 *
 * `key` is the stable id stored by the backend (never rename a key — add a new
 * one instead). `defaultUrl` is what the site shows when nothing has been
 * uploaded, so the site never breaks or shows an empty box.
 */
export type SiteMediaKind = 'image' | 'video';

export type SiteMediaGroup = 'hero' | 'look' | 'diamonds' | 'occasions' | 'pages';

export interface SiteMediaSlot {
  key: string;
  group: SiteMediaGroup;
  /** Short name shown on the admin card. */
  label: string;
  /** Plain-language "where does this appear". */
  where: string;
  kind: SiteMediaKind;
  defaultUrl: string;
  /** Lighter file used on phones for the default video (custom uploads use one file). */
  defaultUrlSmall?: string;
  /** Poster frame shown before the default video plays. */
  defaultPoster?: string;
  /** Advice shown under the preview. */
  recommended: string;
  /** Preview box shape in admin, e.g. '3 / 4'. */
  aspect: string;
}

export const SITE_MEDIA_GROUPS: { key: SiteMediaGroup; tab: string; title: string; description: string }[] = [
  { key: 'hero', tab: 'Top photos', title: 'Homepage — top photos', description: 'The three big photos at the very top of the homepage.' },
  { key: 'look', tab: 'Videos', title: 'Homepage — videos', description: '“Made to be worn” and “Shine every day”. Each tile has a looping video and a small thumbnail photo.' },
  { key: 'diamonds', tab: 'Diamond shapes', title: 'Homepage — Select your diamond', description: 'One photo per diamond shape. Use a diamond on a plain white background.' },
  { key: 'occasions', tab: 'Occasions', title: 'Homepage — Shop for occasions', description: 'The four occasion cards near the bottom of the homepage.' },
  { key: 'pages', tab: 'Other pages', title: 'Other pages', description: 'Sign-in page photo, the store photo in the footer, and the picture shown when someone shares a link to the site.' }
];

const DIAMONDS: [string, string][] = [
  ['round', 'Round'], ['oval', 'Oval'], ['marquise', 'Marquise'], ['radiant', 'Radiant'], ['emerald', 'Emerald'],
  ['cushion', 'Cushion'], ['pear', 'Pear'], ['princess', 'Princess'], ['heart', 'Heart'], ['asscher', 'Asscher']
];

const HERO_TIP = 'Portrait photo, at least 1200 × 1600 px, JPG or WebP. Keep the jewelry near the middle.';
const VIDEO_TIP = 'MP4, portrait (9:16 or 3:4), 5–15 seconds, no sound, under the upload size limit.';
const THUMB_TIP = 'Square product photo on a light background, at least 300 × 300 px.';

export const SITE_MEDIA_SLOTS: SiteMediaSlot[] = [
  // ── Hero ──
  { key: 'home.hero.rings', group: 'hero', label: 'Rings', where: 'Homepage top — left panel', kind: 'image', defaultUrl: '/images/hero/hero-ring-on-hand.webp', recommended: HERO_TIP, aspect: '3 / 4' },
  { key: 'home.hero.bands', group: 'hero', label: 'Wedding bands', where: 'Homepage top — middle panel', kind: 'image', defaultUrl: '/images/hero/hero-eternity-band.webp', recommended: HERO_TIP, aspect: '3 / 4' },
  { key: 'home.hero.earrings', group: 'hero', label: 'Earrings', where: 'Homepage top — right panel', kind: 'image', defaultUrl: '/images/hero/hero-diamond-studs.webp', recommended: HERO_TIP, aspect: '3 / 4' },

  // ── Shop the look: videos + thumbnails ──
  { key: 'home.look.engagement.video', group: 'look', label: 'Engagement rings — video', where: '“Made to be worn” — first tile', kind: 'video', defaultUrl: DEMO_VIDEO.ringOnHand.src, defaultUrlSmall: DEMO_VIDEO.ringOnHand.srcSmall, defaultPoster: DEMO_VIDEO.ringOnHand.poster, recommended: VIDEO_TIP, aspect: '3 / 4' },
  { key: 'home.look.engagement.thumb', group: 'look', label: 'Engagement rings — thumbnail', where: '“Made to be worn” — first tile, small photo', kind: 'image', defaultUrl: '/images/jewelry/engagement-ring-side.webp', recommended: THUMB_TIP, aspect: '1 / 1' },
  { key: 'home.look.bands.video', group: 'look', label: 'Wedding bands — video', where: '“Made to be worn” — second tile', kind: 'video', defaultUrl: DEMO_VIDEO.weddingBand.src, defaultUrlSmall: DEMO_VIDEO.weddingBand.srcSmall, recommended: VIDEO_TIP, aspect: '3 / 4' },
  { key: 'home.look.bands.thumb', group: 'look', label: 'Wedding bands — thumbnail', where: '“Made to be worn” — second tile, small photo', kind: 'image', defaultUrl: '/images/jewelry/twist-band-side.webp', recommended: THUMB_TIP, aspect: '1 / 1' },
  { key: 'home.look.everyday.video', group: 'look', label: 'Everyday jewelry — video', where: '“Shine every day” — first tile', kind: 'video', defaultUrl: DEMO_VIDEO.everydayRings.src, defaultUrlSmall: DEMO_VIDEO.everydayRings.srcSmall, recommended: VIDEO_TIP, aspect: '3 / 4' },
  { key: 'home.look.everyday.thumb', group: 'look', label: 'Everyday jewelry — thumbnail', where: '“Shine every day” — first tile, small photo', kind: 'image', defaultUrl: IMG.catEarrings, recommended: THUMB_TIP, aspect: '1 / 1' },
  { key: 'home.look.silver.video', group: 'look', label: 'Gold-plated silver — video', where: '“Shine every day” — second tile', kind: 'video', defaultUrl: DEMO_VIDEO.goldBracelet.src, defaultUrlSmall: DEMO_VIDEO.goldBracelet.srcSmall, recommended: VIDEO_TIP, aspect: '3 / 4' },
  { key: 'home.look.silver.thumb', group: 'look', label: 'Gold-plated silver — thumbnail', where: '“Shine every day” — second tile, small photo', kind: 'image', defaultUrl: IMG.catSilver, recommended: THUMB_TIP, aspect: '1 / 1' },

  // ── Diamond shapes ──
  ...DIAMONDS.map(([key, name]): SiteMediaSlot => ({
    key: `home.diamond.${key}`,
    group: 'diamonds',
    label: `${name} cut`,
    where: `“Select your diamond” — ${name} circle and popup`,
    kind: 'image',
    defaultUrl: `/images/diamond-shapes/${key}-card.jpg`,
    recommended: 'Square, at least 900 × 900 px, diamond centred on a pure white background.',
    aspect: '1 / 1'
  })),

  // ── Occasions ──
  { key: 'home.occasion.tennis-bracelet', group: 'occasions', label: 'Tennis bracelet', where: '“Shop for occasions” — card 1', kind: 'image', defaultUrl: '/images/jewelry/tennis-bracelet.webp', recommended: 'Portrait or square, at least 900 px wide.', aspect: '4 / 5' },
  { key: 'home.occasion.studs', group: 'occasions', label: 'Diamond studs', where: '“Shop for occasions” — card 2', kind: 'image', defaultUrl: IMG.earring1, recommended: 'Portrait or square, at least 900 px wide.', aspect: '4 / 5' },
  { key: 'home.occasion.cross', group: 'occasions', label: 'Diamond cross', where: '“Shop for occasions” — card 3', kind: 'image', defaultUrl: IMG.necklace3, recommended: 'Portrait or square, at least 900 px wide.', aspect: '4 / 5' },
  { key: 'home.occasion.tennis-necklace', group: 'occasions', label: 'Tennis necklace', where: '“Shop for occasions” — card 4', kind: 'image', defaultUrl: IMG.necklace2, recommended: 'Portrait or square, at least 900 px wide.', aspect: '4 / 5' },

  // ── Other pages ──
  { key: 'account.side', group: 'pages', label: 'Sign-in page photo', where: 'Sign in / create account page — side photo', kind: 'image', defaultUrl: '/images/hero/hero-ring-on-hand.webp', recommended: 'Portrait photo, at least 1000 × 1400 px.', aspect: '3 / 4' },
  { key: 'footer.store', group: 'pages', label: 'Footer store photo', where: 'Bottom of every page — photo under the logo', kind: 'image', defaultUrl: '/images/store/store-front-800.webp', recommended: 'Landscape photo of the store, at least 1200 × 800 px, JPG or WebP.', aspect: '16 / 10' },
  { key: 'seo.share', group: 'pages', label: 'Link preview photo', where: 'Shown when the site is shared on WhatsApp, Facebook, etc.', kind: 'image', defaultUrl: '/images/custom-ring-finished.jpg', recommended: 'Landscape 1200 × 630 px, JPG.', aspect: '1200 / 630' }
];

export const SITE_MEDIA_BY_KEY: Record<string, SiteMediaSlot> =
  Object.fromEntries(SITE_MEDIA_SLOTS.map(s => [s.key, s]));
