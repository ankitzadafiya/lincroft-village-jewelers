# Backend changes — Store gallery (homepage "Moments from our store")

**Date:** 2026-12-02 · **Frontend:** done · **Backend:** needed

## 1. What it is

A new homepage section, **"Moments from our store"**, sits just above "Shop for occasions". One row of photos glides slowly across the page: the showroom, happy customers, the grand opening and the 2024 Choice Award. Clicking a photo opens it full size.

The owner manages these photos in a new admin page, **Admin → Store gallery** (`/admin/gallery`, permission **`content.manage`**). From there they can:

- upload one or more photos
- add or edit a caption
- hide or show a photo
- move a photo earlier or later
- replace a photo's file
- delete a photo

### What the site does before the backend is ready

- **Homepage:** shows 11 built-in photos (shipped with the frontend under `/images/gallery/`). It does this whenever `GET /api/content/gallery` fails, returns 404, or returns no visible photos.
- **Admin page:** if `GET /api/admin/gallery` returns **404**, it shows "The server does not support the store gallery yet" with the built-in photos, and disables uploading.

## 2. Data model — `GalleryPhoto`

| Field | Type | Notes |
|---|---|---|
| `id` | string | server-generated |
| `imageUrl` | string, required | Permanent URL from the upload endpoint (§4), **or** a site path starting with `/images/gallery/` (the built-in photos, see §5). Max 1000 chars. |
| `caption` | string, nullable | Shown on the card and in the full-size view. Max **80** chars. Trim it; save empty as `null`. |
| `alt` | string, nullable | Image description for screen readers. Max 200 chars. |
| `active` | bool, default `true` | `false` = hidden from the homepage, still listed in admin. |
| `sortOrder` | int, default = end of list | Display order, ascending. |
| `mediaId` | string, nullable | id returned by `/admin/media/upload`, if you track media records. |
| `updatedAt` | ISO datetime | server-set |

## 3. Endpoints

### Public

```
GET /api/content/gallery
200 [ GalleryPhoto, ... ]      // only active = true, ordered by sortOrder then createdAt
```
No auth. Can be cached for 5 minutes (CDN or `Cache-Control`).

### Admin (auth + `content.manage`)

```
GET    /api/admin/gallery            → 200 [ GalleryPhoto ]   // all photos, including hidden ones, ordered by sortOrder
POST   /api/admin/gallery            → 201 GalleryPhoto
PUT    /api/admin/gallery/{id}       → 200 GalleryPhoto       // full replace of the editable fields below
DELETE /api/admin/gallery/{id}       → 200 { "message": "Removed" }
```

**POST / PUT body:**

```json
{ "imageUrl": "...", "caption": "Grand opening", "alt": "...", "active": true, "sortOrder": 3, "mediaId": "m_123" }
```

**Validation:**

- `imageUrl` missing or empty → `400 { "message": "Photo is required." }`
- `imageUrl` must be either:
  - an `https://` URL on your upload host, or
  - a path matching `^/images/gallery/[a-z0-9-]+-lg\.webp$` (a built-in photo).
- `caption` longer than 80 characters → `400`.
- Unknown `id` → `404`.
- No auth → `401`. No `content.manage` permission → `403`.

**Reordering:** when the owner moves a photo, the frontend sends a `PUT` for each photo whose `sortOrder` changed. These are usually two, in parallel. No bulk endpoint is needed.

## 4. Uploads — make the file permanent

Uploads reuse the existing `POST /api/admin/media/upload` (`type=image`). The frontend then sends the returned `url` and `id` in `POST /api/admin/gallery` or `PUT /api/admin/gallery/{id}`.

**Important:** this is the same issue as in `BACKEND_SITE_IMAGES.md` §4. The upload endpoint stores files under `/uploads/staging/…`, and they are only moved when a product is saved. On gallery `POST` and `PUT`:

1. move or copy the staged file to a permanent place (suggested: `/uploads/gallery/{shortid}.{ext}`);
2. save and return the final URL.

If a file stays in staging, it will disappear later.

**Nice to have:**

- Generate a smaller copy, about 600 px tall, for the gliding cards. Return it as `thumbnailUrl` and the frontend can use it later.
- Photos straight from a phone can be 3–5 MB, which is heavy for a homepage.

**On delete:** you may delete the uploaded file too. This is not required.

## 5. Built-in photos ("Edit these photos" button)

When the admin list is empty, the admin page shows the 11 built-in photos and an **"Edit these photos"** button. That button sends 11 `POST`s, one per photo, with:

- `imageUrl` set to `/images/gallery/{name}-lg.webp`
- the built-in caption and alt text
- `sortOrder` 0–10

After that, the owner can edit, hide, reorder or delete each photo like any other. **Please accept these site-relative paths** (§3) and do not try to move them: they are static frontend files.

## 6. Test checklist

- [ ] `GET /api/content/gallery` on an empty table → `200 []`. The homepage shows the built-in photos.
- [ ] Admin → Store gallery → "Edit these photos" → 11 rows created. `GET /api/admin/gallery` returns them in order.
- [ ] Upload a JPG → a row is created whose `imageUrl` is **permanent** (not `/uploads/staging/`), and the file still loads after a restart.
- [ ] Set a caption → `PUT` → the homepage shows the caption.
- [ ] Hide a photo (`active: false`) → still in the admin list, gone from `GET /api/content/gallery`.
- [ ] Move a photo → the `sortOrder` values change and the homepage order follows.
- [ ] Delete → `200`; the photo is gone from both lists.
- [ ] `PUT` or `DELETE` with an unknown id → `404`. No token → `401`. User without `content.manage` → `403`.

## 7. Frontend files (for reference)

| File | Purpose |
|---|---|
| `src/app/core/models/content.model.ts` | `GalleryPhoto`, `GalleryPhotoWrite` |
| `src/app/core/services/content.service.ts` | `gallery()`, `adminGallery()`, `create/update/deleteGalleryPhoto()` |
| `src/app/core/catalog/store-gallery.ts` | the 11 built-in photos (names, captions, alt text) |
| `src/app/shared/components/store-gallery/` | the homepage section |
| `src/app/features/admin/gallery/` | Admin → Store gallery page |
| `src/app/core/mock/mock-api.handlers.ts` | mock versions of all endpoints (reference behaviour) |
