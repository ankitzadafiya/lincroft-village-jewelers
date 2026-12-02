export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string;
  parentId?: string | null;
  sortOrder: number;
  active: boolean;
  megaMenu: boolean;
  productCount?: number;
}

export interface CategoryWritePayload {
  name: string;
  slug?: string;
  /** PUT replaces it: send the current value back, or null to clear. */
  description?: string | null;
  /** Upload URL (staging) or permanent URL; the server returns the permanent one. null = remove photo. */
  imageUrl?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  active?: boolean;
  megaMenu?: boolean;
}

export interface Designer {
  id: string;
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string;
  active: boolean;
}

export interface DesignerWriteRequest {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  active?: boolean;
  sortOrder?: number;
}
