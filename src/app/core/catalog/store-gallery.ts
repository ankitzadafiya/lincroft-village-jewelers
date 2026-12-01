/**
 * Built-in photos for the homepage "Moments" gallery (store + happy customers).
 * Shown until the owner manages the list in Admin → Store gallery
 * (and whenever the server has no gallery yet).
 *
 * Files: public/images/gallery/{name}-sm.webp (cards) and {name}-lg.webp (full size).
 */
export interface BuiltInGalleryPhoto {
  name: string;
  caption: string;
  alt: string;
}

export const BUILT_IN_GALLERY: BuiltInGalleryPhoto[] = [
  { name: 'showroom', caption: 'Our Lincroft showroom', alt: 'The Lincroft Village Jewelers showroom with lit display cases' },
  { name: 'ring-moment', caption: 'Finding the one', alt: 'A happy customer holding a ring box at the counter' },
  { name: 'front-desk', caption: 'Welcome in', alt: 'The front desk and photo wall inside the store' },
  { name: 'grand-opening', caption: 'Grand opening', alt: 'Ribbon cutting outside the store with family and friends' },
  { name: 'happy-customers', caption: 'Happy customers', alt: 'Customers at the counter with a gift bag' },
  { name: 'bracelet-fitting', caption: 'A perfect fit', alt: 'A young customer trying on a bracelet' },
  { name: 'showroom-cases', caption: 'Our display cases', alt: 'Display cases filled with jewelry' },
  { name: 'choice-award', caption: '2024 Choice Award — Best Jewelry Store', alt: 'The 2024 Choice Award for best jewelry store' },
  { name: 'holiday-gifts', caption: 'Holiday gifts', alt: 'A customer holding two gift bags in the store' },
  { name: 'showroom-side', caption: 'Inside the store', alt: 'Side view of the showroom and display cases' },
  { name: 'ribbon-cutting', caption: 'Cutting the ribbon', alt: 'Cutting the ribbon at the store opening' }
];

export const galleryCardUrl = (name: string) => `/images/gallery/${name}-sm.webp`;
export const galleryFullUrl = (name: string) => `/images/gallery/${name}-lg.webp`;
