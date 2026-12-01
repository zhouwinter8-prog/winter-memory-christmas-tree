// Render a warm display copy once; keep the original Blob for future edits.
export const WARM_FILTER_VERSION = 1;

export async function warmPhoto(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas unavailable');
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      // Gentle faded contrast with warm highlights and softly lifted shadows.
      const luminance = .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2];
      const shadow = 1 - luminance / 255;
      const red = (data[i] - 128) * .98 + 129;
      const green = (data[i + 1] - 128) * .98 + 129;
      const blue = (data[i + 2] - 128) * .98 + 129;
      data[i] = red * 1.025 + 3 * shadow;
      data[i + 1] = green * 1.008 + 2 * shadow;
      data[i + 2] = blue * .96 + shadow;
      // Alpha is deliberately preserved for transparent uploads.
    }
    context.putImageData(pixels, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(
      value => value ? resolve(value) : reject(new Error('Photo encoding failed')),
      blob.type === 'image/png' ? 'image/png' : 'image/webp', .92,
    ));
  } finally {
    bitmap.close();
  }
}

export async function prepareWarmPhoto(photo) {
  if (photo.warmVersion === WARM_FILTER_VERSION && photo.warmBlob instanceof Blob) return photo;
  return { ...photo, warmBlob: await warmPhoto(photo.blob), warmVersion: WARM_FILTER_VERSION };
}
