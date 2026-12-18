const targetBytes = 500 * 1024;
const photoTypes = ["image/jpeg", "image/png", "image/webp"];

export function photoDimensions(width, height, limit = 1600) {
  const scale = Math.min(1, limit / Math.max(width, height));
  return [width, height].map(side => Math.max(1, Math.round(side * scale)));
}

function encode(canvas, type) {
  return new Promise(resolve => canvas.toBlob(resolve, type, 0.85));
}

async function compress(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");
  try {
    image.src = url;
    await image.decode().catch(() => { throw new Error("Choose a readable JPG, PNG or WebP photo."); });
    const { naturalWidth: width, naturalHeight: height } = image;
    const longest = Math.max(width, height);
    if (longest <= 1600 && file.size <= targetBytes) return file;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    let best = file;
    let limit = Math.min(longest, 1600);
    for (let pass = 0; pass < 3; pass++) {
      [canvas.width, canvas.height] = photoDimensions(width, height, limit);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      let blob = await encode(canvas, "image/webp");
      // Safari may return PNG for an unsupported encoder. Keep transparency intact.
      if (blob?.type !== "image/webp") {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let transparent = false;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] < 255) { transparent = true; break; }
        }
        blob = await encode(canvas, transparent ? "image/png" : "image/jpeg");
      }
      if (!blob?.size) break;
      if (blob.size < best.size) best = blob;
      if (blob.size <= targetBytes || limit <= 960) break;
      limit = Math.max(960, Math.floor(limit * Math.sqrt(targetBytes / blob.size) * 0.95));
    }
    if (best === file) return file;
    const extension = best.type === "image/jpeg" ? "jpg" : best.type.split("/")[1];
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([best], base + "." + extension, { type: best.type });
  } catch (error) {
    if (!image.naturalWidth) throw error;
    return file;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

export async function optimizePhoto(file, maxMB) {
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose a photo up to 20 MB.");
  // Keep other product image formats, such as animated GIFs, unchanged.
  const result = photoTypes.includes(file.type) ? await compress(file) : file;
  if (result.size > maxMB * 1024 * 1024) {
    throw new Error(`Choose a smaller image. The upload must be under ${maxMB} MB after compression.`);
  }
  return result;
}
