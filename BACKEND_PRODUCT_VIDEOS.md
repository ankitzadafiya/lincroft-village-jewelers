# Backend changes — Product videos: web-size files and real thumbnails

**Date:** 2026-12-02 · **Priority:** High (page speed + broken thumbnails) · **Frontend:** safety fallback done · **Backend:** needed

## 1. The problem

The live API was checked on 2026-12-02. Two things are wrong with every product video imported from the Drive folders.

| | What we found |
|---|---|
| Products with videos | **12 of 42** |
| Videos | **34** |
| Videos whose `thumbnailUrl` is the `.mp4` file itself | **34 of 34** |
| Video file size (sample) | **34–98 MB each** |
| Video format | 2160 × 2160 (4K), ~22 Mbit/s, 15 s, H.264 |
| Ready for streaming ("faststart") | **No.** The `moov` index is at the end of the file. |

**Effects:**

1. **Broken thumbnails.** `thumbnailUrl` should be a picture. Because it points to the `.mp4`, every `<img>` that uses it shows a broken image: product page thumbnails, the video cover (`poster`), and anywhere else a thumbnail is shown.
2. **Very slow product pages.** A product page with 3 videos points to 130–300 MB of video. Even playing one video on a phone means downloading tens of MB. Because the files are not set up for streaming, the browser must also read the end of the file before it can show anything.

**Example:** `/api/products/celine-pear-hidden-halo-engagement-ring`

```json
{
  "url":          "https://pub-…r2.dev/products/LR10998AF/drivefolder-01a23371ddb7….mp4",
  "thumbnailUrl": "https://pub-…r2.dev/products/LR10998AF/drivefolder-01a23371ddb7….mp4",
  "type": "video"
}
```

> **Please also check:** the videos on this product appear to show a **rectangular (radiant-cut) stone**, but the product is a **pear** ring. The Drive folder → product mapping for `LR10998AF` may be wrong.

### What the frontend does now (temporary)

When `thumbnailUrl` is missing or is a video file, the product page draws the video's first frame as the thumbnail. This avoids broken images, but each visitor's browser still has to download part of every heavy video. It is a safety net, not a fix.

When `thumbnailUrl` is a real image, the frontend uses it automatically. **No frontend change is needed** once the backend is fixed.

## 2. What to change

Process every product video **once, on the server**, whenever a video is imported (Drive import, Excel import) or uploaded (`POST /api/admin/media/upload` with `type=video`).

### 2.1 Convert the video to web size

- Max **1080 px** on the long side (keep the aspect ratio; never upscale).
- H.264 (`high` profile), `yuv420p`.
- **CRF 23**.
- **No audio.** These are silent product spins.
- **`+faststart`**, so the index is at the start of the file and it streams.

```bash
ffmpeg -i input.mp4 \
  -vf "scale='min(1080,iw)':-2" \
  -c:v libx264 -preset slow -crf 23 -profile:v high -pix_fmt yuv420p \
  -an -movflags +faststart \
  output.mp4
```

**Measured on the product above:**

- **44.8 MB → 1.9 MB** (24× smaller).
- No visible quality loss when compared frame by frame.
- About 25 s of processing for a 15 s clip.

### 2.2 Make a real thumbnail image

Take one frame about 1 second in, about 800 px wide, as JPG (WebP is also fine):

```bash
ffmpeg -ss 1 -i input.mp4 -frames:v 1 -vf "scale=800:-2" -q:v 3 poster.jpg
```

Measured: **18 KB**.

### 2.3 Save and return the right URLs

| Field | Must be |
|---|---|
| `url` | the **converted** `.mp4` from §2.1 |
| `thumbnailUrl` | the **image** from §2.2. **Never** an `.mp4`, never the same as `url`. |
| `type` | `"video"` |

**Optional:**

- Keep the original 4K file elsewhere if you want an archive, but do not return it in the API.
- Add `width`, `height` and `durationSeconds` if they are easy to get.

**Where:**

- Store under the product's folder as you do now, e.g. `products/{SKU}/{id}.mp4` and `products/{SKU}/{id}-poster.jpg`.
- Files must be **permanent**, not in staging. See the staging note in `BACKEND_SITE_IMAGES.md` §4.

**When:**

- Converting takes several seconds, so run it in a **background job** after upload or import.
- Until the job finishes, either:
  - keep the original `url` and set `thumbnailUrl` to `null` (the frontend handles `null`), or
  - only publish the video when the job is done.

## 3. Fix the existing data (one-time backfill)

All **34 existing videos** on the 12 products need this once:

1. For each product media item with `type = "video"`: download the file, run §2.1 and §2.2, upload both results.
2. Update `url` and `thumbnailUrl` on the record.
3. Optionally delete the old 4K file, or move it to an archive folder, to save storage.

A small script or admin endpoint is fine. Please run it on staging first and spot-check 2–3 products.

## 4. Test checklist

- [ ] `GET /api/products/{slug}` for a product with videos: every video's `thumbnailUrl` ends in `.jpg` or `.webp` and opens as a picture in the browser.
- [ ] Each video `url` is about **5 MB or less** for a 15 s clip.
- [ ] Each video is web-ready. Check with `ffprobe -v trace video.mp4 2>&1 | grep -m1 -E "moov|mdat"` (`moov` must come first), or open the URL in Chrome: it should start playing almost at once.
- [ ] Uploading a new video in Admin → Products: after processing, the same two rules hold.
- [ ] A Drive or Excel import of a product with a video: the same two rules hold.
- [ ] On the product page (Celine Pear Hidden-Halo Engagement Ring), the video thumbnails show pictures, and on a phone the video starts in about 1–2 s.
- [ ] The `LR10998AF` videos match the product (see the note in §1).

## 5. Frontend files (for reference)

| File | What it does |
|---|---|
| `src/app/shared/components/product-gallery/product-gallery.component.ts` | `posterOf()`: uses `thumbnailUrl` only when it is a real image; otherwise shows the video's first frame. |
| `src/app/shared/components/product-gallery/product-gallery.component.html` | thumbnails, main player `poster`, full-screen viewer |
