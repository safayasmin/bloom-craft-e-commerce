export function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    if (!src || typeof src !== "string") {
      reject(new Error("Invalid image source."));
      return;
    }

    const img = new Image();

    if (/^https?:\/\//i.test(src) && typeof window !== "undefined") {
      try {
        const parsed = new URL(src, window.location.origin);
        if (parsed.origin !== window.location.origin) {
          img.crossOrigin = "anonymous";
        }
      } catch {
        // Ignore URL parsing fallback
      }
    }

    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load product image."));
    img.src = src;
  });
}

export async function getCroppedImageDataUrl(
  imageSrc,
  pixelCrop,
  maxDimension = 1200
) {
  const image = await loadHtmlImage(imageSrc);

  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;

  if (!naturalWidth || !naturalHeight) {
    throw new Error("Product image has invalid dimensions.");
  }

  const safeX = Math.max(0, Math.min(Math.round(pixelCrop.x), naturalWidth - 1));
  const safeY = Math.max(0, Math.min(Math.round(pixelCrop.y), naturalHeight - 1));
  const safeWidth = Math.max(
    1,
    Math.min(Math.round(pixelCrop.width), naturalWidth - safeX)
  );
  const safeHeight = Math.max(
    1,
    Math.min(Math.round(pixelCrop.height), naturalHeight - safeY)
  );

  const scale = Math.min(
    1,
    maxDimension / Math.max(safeWidth, safeHeight)
  );
  const targetWidth = Math.max(1, Math.round(safeWidth * scale));
  const targetHeight = Math.max(1, Math.round(safeHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    safeX,
    safeY,
    safeWidth,
    safeHeight,
    0,
    0,
    targetWidth,
    targetHeight
  );

  try {
    const webp = canvas.toDataURL("image/webp", 0.94);
    if (webp.startsWith("data:image/webp")) {
      return webp;
    }
  } catch {
    // Fallback to PNG below
  }

  return canvas.toDataURL("image/png");
}

export function buildProductDetailCropPresets(
  product,
  naturalWidth,
  naturalHeight
) {
  if (!naturalWidth || !naturalHeight) return [];

  const combinedText = `${product?.title || ""} ${
    product?.description || ""
  }`.toLowerCase();

  const hasPotOrVase = /\b(pot|vase|planter|ceramic|glass|jar|urn|basket|bucket|bowl)\b/i.test(
    combinedText
  );

  const hasWrapOrRibbon = /\b(bouquet|wrap|wrapped|ribbon|stem|stems|bridal)\b/i.test(
    combinedText
  );

  const toPixels = (rx, ry, rw, rh) => ({
    x: Math.round(naturalWidth * rx),
    y: Math.round(naturalHeight * ry),
    width: Math.max(1, Math.round(naturalWidth * rw)),
    height: Math.max(1, Math.round(naturalHeight * rh)),
  });

  const presets = [
    {
      id: "bloom-closeup",
      label: "Flower Close-Up",
      pixelCrop: toPixels(0.22, 0.1, 0.56, 0.56),
    },
    {
      id: "petal-detail",
      label: "Petal Detail",
      pixelCrop: toPixels(0.32, 0.2, 0.36, 0.36),
    },
  ];

  if (hasPotOrVase) {
    presets.push({
      id: "vessel-detail",
      label: "Pot / Vase Close-Up",
      pixelCrop: toPixels(0.24, 0.46, 0.52, 0.5),
    });
  } else if (hasWrapOrRibbon) {
    presets.push({
      id: "wrap-detail",
      label: "Arrangement Base",
      pixelCrop: toPixels(0.22, 0.46, 0.56, 0.48),
    });
  }

  return presets;
}
