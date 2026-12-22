/**
 * Client-side image compression and size validation before saving data URLs
 * inside Firestore fabric documents (protects against the 1 MB document limit).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDim?: number; maxLengthChars?: number } = {}
): Promise<string> {
  const maxDim = options.maxDim ?? 900;
  const maxLengthChars = options.maxLengthChars ?? 180_000;

  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid JPG, PNG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Source image exceeds 15 MB. Please select a smaller image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read image file.'));
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to decode selected image.'));
    el.src = rawDataUrl;
  });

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

  // Paint crisp white canvas under transparent PNGs before encoding JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.82, 0.72, 0.62, 0.5];
  for (const q of qualities) {
    const encoded = canvas.toDataURL('image/jpeg', q);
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
    sctx.fillStyle = '#FFFFFF';
    sctx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
    const smallerUrl = smallerCanvas.toDataURL('image/jpeg', 0.68);
    if (smallerUrl.length <= maxLengthChars) {
      return smallerUrl;
    }
  }

  throw new Error(
    'Compressed image still exceeds Firestore size budget. Please use a simpler or smaller photo.'
  );
}
