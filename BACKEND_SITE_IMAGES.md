# Backend Changes — Admin "Site Images" (storefront photos & videos) (2026-11-30)

**Repo:** Lincroft Village Jewelers (Angular storefront + admin)
**Audience:** Backend / API team
**Status:** Frontend is finished. Until the endpoints below exist, the site shows its built-in photos (the public call returns 404 and the frontend silently falls back), and the admin page shows a notice that saving is not available yet.

---

## 1. What this is

A new admin screen, **Admin → Site images** (`/admin/site-images`, permission `content.manage`), lets the owner replace the main storefront photos and videos without a developer:

- 28 fixed **slots**, grouped: homepage top photos (3), homepage videos + thumbnails (8), "Select your diamond" shapes (10), "Shop for occasions" cards (4), sign-in page photo (1), footer store photo (1), link-preview photo (1).
- Each slot: preview → **Upload / Replace** → preview of the new file → **Save**. **Use original** goes back to the built-in file.
- Uploads reuse the existing `POST /api/admin/media/upload`.

The backend only stores **which URL is in which slot**. Defaults live in the frontend, so a slot with no row = built-in file.

---

## 2. Data model

One small table (or collection):

| Column | Type | Notes |
|---|---|---|
| `key` | string, **PK** | slot id, e.g. `home.hero.rings` (max 64 chars, `[a-z0-9.-]`) |
| `url` | string | final public URL of the file (absolute or site-relative) |
| `type` | `image` \| `video` | must match the slot's kind (see §5) |
| `mediaId` | string, nullable | id returned by the upload endpoint, if you track media records |
| `updatedAt` | datetime (UTC) | |
| `updatedBy` | string, nullable | admin email/name |

No row for a key = use the frontend default. "Use original" = delete the row.

---

## 3. Endpoints

### 3.1 Public — read all overrides
```
GET /api/site-media            (no auth, cacheable)
200 [
  { "key": "home.hero.rings", "url": "https://…/uploads/site/home.hero.rings-01ab.jpg", "type": "image", "updatedAt": "2026-11-30T10:12:00Z" },
  { "key": "home.look.engagement.video", "url": "https://…/uploads/site/…mp4", "type": "video", "updatedAt": "…" }
]
```
- Return **only slots that have an override** (empty array `[]` when none).
- Called once on every page load, before the app renders (frontend waits max 2.5 s, then uses defaults). Keep it fast; a short cache (`Cache-Control: public, max-age=60`) is fine. Bust/refresh the cache on PUT/DELETE.
- `mediaId` / `updatedBy` may be omitted here.

### 3.2 Admin — list (same shape, with audit fields)
```
GET /api/admin/site-media      (Admin, permission content.manage)
200 [ { "key", "url", "type", "mediaId", "updatedAt", "updatedBy" } ]
```

### 3.3 Admin — set / replace one slot
```
PUT /api/admin/site-media/{key}        (Admin, content.manage)
{ "url": "<url returned by /admin/media/upload>", "type": "image", "mediaId": "m_123" }

200 { "key", "url", "type", "mediaId", "updatedAt", "updatedBy" }
```
- Upsert by `key`.
- **Important — make the file permanent.** The upload endpoint currently stores files under `/uploads/staging/…` and they are only moved when a *product* is saved (see the thumbnail bug in `BACKEND_PRODUCT_OPTIONS_AND_BULK_EDIT.md` §2.6). For this endpoint you must **move/copy the staged file to a permanent location** (suggested: `/uploads/site/{key}-{shortid}.{ext}`) and **return and store the final URL**. The frontend uses the `url` from this response.
- Validation (`400 { "message": "…" }`, shown to the admin as-is):
  - unknown `key` → `"Unknown site image slot."` (allowed keys in §5)
  - missing `url` → `"url is required."`
  - wrong type → `"This slot needs a video."` / `"This slot needs a image."`
  - url not from our own upload storage → reject (prevents hot-linking arbitrary sites)

### 3.4 Admin — back to the original
```
DELETE /api/admin/site-media/{key}     (Admin, content.manage)
200 { "message": "Reset to default" }
```
- Delete the row. Deleting the old file is optional (the admin confirm text says the uploaded file is *not* deleted, so keeping it is fine). Unknown key → 404 or 200, either is OK.

---

## 4. Uploads (existing endpoint, no change except limits)

`POST /api/admin/media/upload` (multipart: `file`, `type` = `image|video`) is reused.
- Images: JPG / PNG / WebP. Videos: MP4 / WebM.
- Please make sure the **video size limit** allows short homepage clips (frontend limit comes from `environment.media.maxVideoSizeMb`; suggest ≥ 50 MB on the server).
- Serve uploaded videos with `Accept-Ranges: bytes` (needed for smooth `<video>` playback / seeking on iPhone Safari) and correct `Content-Type` (`video/mp4`).

---

## 5. Allowed slot keys (must match exactly)

Source of truth in the frontend: `src/app/core/catalog/site-media.ts`.

| Key | Type | Where on site |
|---|---|---|
| `home.hero.rings` | image | Homepage top — left panel |
| `home.hero.bands` | image | Homepage top — middle panel |
| `home.hero.earrings` | image | Homepage top — right panel |
| `home.look.engagement.video` | **video** | "Made to be worn" — tile 1 |
| `home.look.engagement.thumb` | image | "Made to be worn" — tile 1 thumbnail |
| `home.look.bands.video` | **video** | "Made to be worn" — tile 2 |
| `home.look.bands.thumb` | image | "Made to be worn" — tile 2 thumbnail |
| `home.look.everyday.video` | **video** | "Shine every day" — tile 1 |
| `home.look.everyday.thumb` | image | "Shine every day" — tile 1 thumbnail |
| `home.look.silver.video` | **video** | "Shine every day" — tile 2 |
| `home.look.silver.thumb` | image | "Shine every day" — tile 2 thumbnail |
| `home.diamond.round` | image | Select your diamond — Round |
| `home.diamond.oval` | image | — Oval |
| `home.diamond.marquise` | image | — Marquise |
| `home.diamond.radiant` | image | — Radiant |
| `home.diamond.emerald` | image | — Emerald |
| `home.diamond.cushion` | image | — Cushion |
| `home.diamond.pear` | image | — Pear |
| `home.diamond.princess` | image | — Princess |
| `home.diamond.heart` | image | — Heart |
| `home.diamond.asscher` | image | — Asscher |
| `home.occasion.tennis-bracelet` | image | Shop for occasions — card 1 |
| `home.occasion.studs` | image | — card 2 |
| `home.occasion.cross` | image | — card 3 |
| `home.occasion.tennis-necklace` | image | — card 4 |
| `account.side` | image | Sign-in / create account page photo |
| `footer.store` | image | Store photo in the footer, under the logo — **new (2026-12-02), please add to the allowed keys** |
| `seo.share` | image | Link-preview photo (Open Graph / Twitter / JSON-LD) |

Simplest validation: keep this list as a constant (or a regex `^(home\.(hero|look|diamond|occasion)\.[a-z0-9.-]+|account\.side|footer\.store|seo\.share)$` plus a type check: keys ending in `.video` are videos, everything else images).

---

## 6. Link-preview photo (`seo.share`) — optional server part

The frontend uses `seo.share` for `og:image` / `twitter:image` and the JSON-LD `image`. (The JSON-LD `logo` now always uses the fixed brand file `/images/brand/logo-original-1200.png`.) Google renders JavaScript, so it sees the override. **WhatsApp / Facebook / iMessage do not run JavaScript**; they read the static `index.html` (currently `/images/custom-ring-finished.jpg`). If the owner wants those apps to show the new photo too, the server that serves `index.html` can replace the `og:image` / `twitter:image` meta tags with the `seo.share` URL. Nice to have, not required.

---

## 7. Test checklist

- [ ] `GET /api/site-media` with no overrides → `200 []`.
- [ ] Upload an image, `PUT home.hero.rings` with its URL → response `url` is a **permanent** path (not `/uploads/staging/`), and the file still loads after 24 h / a server restart.
- [ ] `GET /api/site-media` now includes `home.hero.rings`; homepage shows the new photo after reload.
- [ ] `PUT home.look.engagement.video` with `type: "image"` → 400 "This slot needs a video."
- [ ] `PUT unknown.key` → 400 "Unknown site image slot."
- [ ] `DELETE home.hero.rings` → homepage shows the original photo again.
- [ ] Non-admin / no `content.manage` → 401/403 on all `/api/admin/site-media*` routes.
- [ ] Uploaded MP4 plays on iPhone Safari (range requests).

---

## 8. Frontend files (for reference)

| File | Purpose |
|---|---|
| `src/app/core/catalog/site-media.ts` | the 28 slots: key, type, defaults, recommended sizes |
| `src/app/core/models/site-media.model.ts` | `SiteMediaOverride`, `SiteMediaWrite` |
| `src/app/core/services/site-media.service.ts` | `GET /site-media` at startup + admin GET/PUT/DELETE |
| `src/app/features/admin/site-images/*` | the admin screen |
| `src/app/core/mock/mock-api.handlers.ts` | mock implementation of all four endpoints (reference behaviour) |
| `hero-triptych`, `home`, `diamond-shapes`, `account`, `seo.service` | read their photos/videos through the service |

**Try it without a backend:** set `ACTIVE_BACKEND = 'mock'` in `src/environments/api-backend.ts`, log in as `admin@lincroftjewelers.com` / `demo1234`, open Admin → Site images (mock storage resets on page reload). Set it back to `'production'` afterwards.
