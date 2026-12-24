import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { storage } from './firebase';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read image file.'));
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to decode selected image.'));
    el.src = src;
  });
}

function validateImageFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid JPG, PNG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Source image exceeds 15 MB. Please select a smaller image.');
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Unable to encode image.'));
      },
      mime,
      quality
    );
  });
}

/**
 * Client-side image compression and size validation before saving data URLs
 * inside Firestore fabric documents (protects against the 1 MB document limit).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDim?: number; maxLengthChars?: number; preserveAlpha?: boolean } = {}
): Promise<string> {
  const maxDim = options.maxDim ?? 900;
  const maxLengthChars = options.maxLengthChars ?? 180_000;
  const preserveAlpha = Boolean(options.preserveAlpha);

  validateImageFile(file);

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const naturalW = img.naturalWidth || 1;
  const naturalH = img.naturalHeight || 1;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not available in this browser.');
  }

  if (!preserveAlpha) {
    // Paint crisp white canvas under transparent PNGs before encoding JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const mime = preserveAlpha ? 'image/webp' : 'image/jpeg';
  const qualities = [0.82, 0.72, 0.62, 0.5];
  for (const q of qualities) {
    const encoded = canvas.toDataURL(mime, q);
    if (encoded.length <= maxLengthChars) {
      return encoded;
    }
  }

  // Fallback tighter resize if an unusually detailed photo still exceeds budget
  const smallerCanvas = document.createElement('canvas');
  smallerCanvas.width = Math.max(1, Math.round(targetW * 0.65));
  smallerCanvas.height = Math.max(1, Math.round(targetH * 0.65));
  const sctx = smallerCanvas.getContext('2d');
  if (sctx) {
    if (!preserveAlpha) {
      sctx.fillStyle = '#FFFFFF';
      sctx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
    }
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
    const smallerUrl = smallerCanvas.toDataURL(mime, 0.68);
    if (smallerUrl.length <= maxLengthChars) {
      return smallerUrl;
    }
  }

  throw new Error(
    'Compressed image still exceeds Firestore size budget. Please use a simpler or smaller photo.'
  );
}

export interface UploadedStorefrontImage {
  url: string;
  storagePath?: string;
  source: 'storage' | 'inline';
  sizeBytes: number;
  width: number;
  height: number;
  fallbackReason?: string;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = window.setTimeout(
      () => reject(new Error('Cloud storage upload timed out.')),
      timeoutMs
    );
    promise.then(
      (value) => {
        window.clearTimeout(id);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(id);
        reject(err);
      }
    );
  });
}

/**
 * Compresses an image at crisp high resolution (up to 1600px) and uploads it to
 * Firebase Cloud Storage so storefront documents stay tiny and photos remain sharp.
 * Falls back gracefully to a compressed inline data URL if Cloud Storage is not yet
 * enabled or denies writes.
 */
export async function uploadStorefrontImage(
  file: File,
  options: {
    folder: 'cover' | 'hero' | 'editorial';
    preserveAlpha?: boolean;
    maxCloudDim?: number;
    fallbackMaxDim?: number;
    fallbackMaxChars?: number;
  }
): Promise<UploadedStorefrontImage> {
  validateImageFile(file);

  const preserveAlpha = Boolean(options.preserveAlpha);
  const maxCloudDim = options.maxCloudDim ?? 1600;
  const fallbackMaxDim = options.fallbackMaxDim ?? 820;
  const fallbackMaxChars = options.fallbackMaxChars ?? 82_000;

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const naturalW = img.naturalWidth || 1;
  const naturalH = img.naturalHeight || 1;
  const scale = Math.min(1, maxCloudDim / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not available in this browser.');
  }

  if (!preserveAlpha) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const mime = preserveAlpha ? 'image/webp' : 'image/jpeg';
  const ext = preserveAlpha ? 'webp' : 'jpg';
  const blob = await canvasToBlob(canvas, mime, preserveAlpha ? 0.88 : 0.86);

  const cleanName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `storefront/${options.folder}/${cleanName}`;

  try {
    const fileRef = storageRef(storage, path);
    await withTimeout(
      uploadBytes(fileRef, blob, {
        contentType: mime,
        cacheControl: 'public,max-age=31536000,immutable',
      }),
      12_000
    );
    const url = await withTimeout(getDownloadURL(fileRef), 8_000);
    return {
      url,
      storagePath: path,
      source: 'storage',
      sizeBytes: blob.size,
      width: targetW,
      height: targetH,
    };
  } catch (err) {
    // Graceful inline fallback if Cloud Storage bucket or rules aren't active yet
    const fallbackReason =
      err instanceof Error ? err.message : 'Cloud storage unavailable.';
    const dataUrl = await compressImageFileToDataUrl(file, {
      maxDim: fallbackMaxDim,
      maxLengthChars: fallbackMaxChars,
      preserveAlpha,
    });
    return {
      url: dataUrl,
      source: 'inline',
      sizeBytes: dataUrl.length,
      width: Math.min(naturalW, fallbackMaxDim),
      height: Math.min(naturalH, fallbackMaxDim),
      fallbackReason,
    };
  }
}

/**
 * Best-effort deletion for Cloud Storage storefront assets when staff delete
 * an uploaded cover image. Never throws so UI/Firestore deletion always succeeds.
 */
export async function deleteStorefrontImage(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.startsWith('storefront/')) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch {
    // Ignore missing object or rules denial during cleanup
  }
}
