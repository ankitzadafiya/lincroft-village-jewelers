export interface Testimonial {
  id: string;
  name: string;
  location?: string;
  quote: string;
  rating: number;
  active: boolean;
  sortOrder: number;
}

export interface TestimonialWriteRequest {
  name: string;
  location?: string;
  quote: string;
  rating: number;
  active?: boolean;
  sortOrder?: number;
}

export interface ServiceOffering {
  id: string;
  slug: string;
  title: string;
  summary?: string;
  description?: string;
  imageUrl?: string;
  active: boolean;
  sortOrder: number;
}

export interface ServiceOfferingWriteRequest {
  title: string;
  slug?: string;
  summary?: string;
  description?: string;
  imageUrl?: string;
  active?: boolean;
  sortOrder?: number;
}

export interface InstagramPost {
  id: string;
  imageUrl: string;
  alt?: string;
  href?: string;
  active: boolean;
  sortOrder: number;
}

export interface InstagramPostWriteRequest {
  imageUrl: string;
  alt?: string;
  href?: string;
  active?: boolean;
  sortOrder?: number;
}

/** Homepage "Moments" gallery: store photos and happy customers (Admin → Store gallery). */
export interface GalleryPhoto {
  id: string;
  /** Permanent URL from the upload endpoint, or a site path like /images/gallery/x.webp. */
  imageUrl: string;
  caption?: string | null;
  alt?: string | null;
  active: boolean;
  sortOrder: number;
  mediaId?: string | null;
  updatedAt?: string | null;
}

export interface GalleryPhotoWrite {
  imageUrl: string;
  caption?: string | null;
  alt?: string | null;
  active?: boolean;
  sortOrder?: number;
  mediaId?: string | null;
}

export interface HomeContent {
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImage?: string;
  aboutExcerpt?: string;
}

