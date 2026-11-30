/** A custom photo/video the owner uploaded for one storefront slot. */
export interface SiteMediaOverride {
  /** Slot key, e.g. "home.hero.rings" (see core/catalog/site-media.ts). */
  key: string;
  url: string;
  type: 'image' | 'video';
  /** Id of the uploaded media record, when the backend keeps one. */
  mediaId?: string | null;
  updatedAt: string;
  /** Email/name of the admin who changed it (admin list only). */
  updatedBy?: string | null;
}

/** PUT /api/admin/site-media/{key} */
export interface SiteMediaWrite {
  url: string;
  type: 'image' | 'video';
  mediaId?: string | null;
}
