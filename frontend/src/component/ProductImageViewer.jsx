import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { FiHeart } from "./Icons";
import ImageCropModal from "./ImageCropModal";
import ImageZoomModal from "./ImageZoomModal";
import {
  buildProductDetailCropPresets,
  getCroppedImageDataUrl,
  loadHtmlImage,
} from "../utils/imageCropUtils";

const MIN_INLINE_ZOOM = 1;
const MAX_INLINE_ZOOM = 3;

const clampInlineZoom = (value) =>
  Math.min(MAX_INLINE_ZOOM, Math.max(MIN_INLINE_ZOOM, Number(value.toFixed(2))));

const ProductImageViewer = ({
  product,
  categoryLabel,
  categoryPath,
  isWishlisted,
  updatingWishlist,
  onToggleWishlist,
}) => {
  const [imageError, setImageError] = useState(false);
  const [presetCrops, setPresetCrops] = useState([]);
  const [customCrops, setCustomCrops] = useState([]);
  const [activeViewId, setActiveViewId] = useState("full");

  const [inlineZoom, setInlineZoom] = useState(1);
  const [inlinePan, setInlinePan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);

  const viewerRef = useRef(null);
  const dragStartRef = useRef(null);
  const didDragRef = useRef(false);
  const pinchStartRef = useRef(null);

  const originalSrc = product?.img || "";

  // Generate product-relevant crop thumbnails directly from the single original image
  useEffect(() => {
    if (!originalSrc) return undefined;

    let isCancelled = false;

    loadHtmlImage(originalSrc)
      .then(async (loadedImg) => {
        if (isCancelled) return;
        const naturalWidth = loadedImg.naturalWidth || loadedImg.width;
        const naturalHeight = loadedImg.naturalHeight || loadedImg.height;

        const regions = buildProductDetailCropPresets(
          product,
          naturalWidth,
          naturalHeight
        );

        const generated = await Promise.all(
          regions.map(async (region) => {
            try {
              const dataUrl = await getCroppedImageDataUrl(
                originalSrc,
                region.pixelCrop,
                900
              );
              return {
                id: region.id,
                label: region.label,
                src: dataUrl,
                thumbSrc: dataUrl,
                isCustom: false,
              };
            } catch {
              return null;
            }
          })
        );

        if (!isCancelled) {
          setPresetCrops(generated.filter(Boolean));
          setImageError(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setPresetCrops([]);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [originalSrc, product]);

  const hasPotOrVase = useMemo(() => {
    const combinedText = `${product?.title || ""} ${
      product?.description || ""
    }`;
    return /\b(pot|vase|planter|ceramic|glass|jar|urn|basket|bucket|bowl)\b/i.test(
      combinedText
    );
  }, [product?.title, product?.description]);

  const views = useMemo(() => {
    const extraApiImages = [
      ...(Array.isArray(product?.images) ? product.images : []),
      ...(Array.isArray(product?.additional_images)
        ? product.additional_images
        : []),
    ]
      .filter(
        (src) => typeof src === "string" && src.trim() && src !== originalSrc
      )
      .map((src, idx) => ({
        id: `gallery-${idx}`,
        label: `View ${idx + 2}`,
        src,
        thumbSrc: src,
        isCustom: false,
      }));

    const baseViews = originalSrc
      ? [
          {
            id: "full",
            label: "Full View",
            src: originalSrc,
            thumbSrc: originalSrc,
            isCustom: false,
          },
          ...extraApiImages,
          ...presetCrops,
          ...customCrops,
        ]
      : [];

    return baseViews;
  }, [originalSrc, product, presetCrops, customCrops]);

  const activeView =
    views.find((v) => v.id === activeViewId) || views[0] || null;

  const clampInlinePan = useCallback((nextX, nextY, targetZoom) => {
    if (targetZoom <= 1 || !viewerRef.current) {
      return { x: 0, y: 0 };
    }
    const rect = viewerRef.current.getBoundingClientRect();
    const maxOffsetX = (rect.width * (targetZoom - 1)) / 2;
    const maxOffsetY = (rect.height * (targetZoom - 1)) / 2;

    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  }, []);

  const updateInlineZoom = useCallback(
    (nextZoom) => {
      const clamped = clampInlineZoom(nextZoom);
      setInlineZoom(clamped);
      setInlinePan((prev) => clampInlinePan(prev.x, prev.y, clamped));
    },
    [clampInlinePan]
  );

  const resetInlineZoom = useCallback(() => {
    setInlineZoom(1);
    setInlinePan({ x: 0, y: 0 });
  }, []);

  const handleSelectView = (viewId) => {
    setActiveViewId(viewId);
    setImageError(false);
    resetInlineZoom();
  };

  const handleResetAllViews = () => {
    setActiveViewId("full");
    setCustomCrops([]);
    setImageError(false);
    resetInlineZoom();
  };

  const handleApplyCustomCrop = (cropData) => {
    const newId = `custom-${Date.now()}`;
    const newCrop = {
      id: newId,
      label: cropData.label,
      src: cropData.src,
      thumbSrc: cropData.thumbSrc,
      isCustom: true,
    };

    setCustomCrops((prev) => [...prev, newCrop]);
    setActiveViewId(newId);
    setImageError(false);
    resetInlineZoom();
  };

  const handleRemoveCustomCrop = (event, cropId) => {
    event.stopPropagation();
    setCustomCrops((prev) => prev.filter((item) => item.id !== cropId));
    if (activeViewId === cropId) {
      setActiveViewId("full");
      resetInlineZoom();
    }
  };

  // Mouse wheel zoom inside main preview when zoomed or using Ctrl/zoom interaction
  useEffect(() => {
    const container = viewerRef.current;
    if (!container || inlineZoom <= 1) return undefined;

    const handleWheel = (event) => {
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.25 : -0.25;
      setInlineZoom((prev) => {
        const nextZoom = clampInlineZoom(prev + delta);
        setInlinePan((prevPan) =>
          clampInlinePan(prevPan.x, prevPan.y, nextZoom)
        );
        return nextZoom;
      });
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [inlineZoom, clampInlinePan]);

  const handleMouseDown = (event) => {
    if (inlineZoom <= 1) return;
    event.preventDefault();
    setIsDragging(true);
    didDragRef.current = false;
    dragStartRef.current = {
      startX: event.clientX - inlinePan.x,
      startY: event.clientY - inlinePan.y,
    };
  };

  const handleMouseMove = (event) => {
    if (!isDragging || !dragStartRef.current) return;
    didDragRef.current = true;
    const next = clampInlinePan(
      event.clientX - dragStartRef.current.startX,
      event.clientY - dragStartRef.current.startY,
      inlineZoom
    );
    setInlinePan(next);
  };

  const stopDragging = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleTouchStart = (event) => {
    if (event.touches.length === 2) {
      const [t1, t2] = event.touches;
      pinchStartRef.current = {
        distance: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
        startZoom: inlineZoom,
      };
      dragStartRef.current = null;
      return;
    }

    if (event.touches.length === 1 && inlineZoom > 1) {
      const t = event.touches[0];
      didDragRef.current = false;
      dragStartRef.current = {
        startX: t.clientX - inlinePan.x,
        startY: t.clientY - inlinePan.y,
      };
    }
  };

  const handleTouchMove = (event) => {
    if (event.touches.length === 2 && pinchStartRef.current) {
      const [t1, t2] = event.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (pinchStartRef.current.distance > 0) {
        const nextZoom = clampInlineZoom(
          pinchStartRef.current.startZoom *
            (dist / pinchStartRef.current.distance)
        );
        setInlineZoom(nextZoom);
        setInlinePan((prev) => clampInlinePan(prev.x, prev.y, nextZoom));
      }
      return;
    }

    if (event.touches.length === 1 && dragStartRef.current && inlineZoom > 1) {
      const t = event.touches[0];
      didDragRef.current = true;
      const next = clampInlinePan(
        t.clientX - dragStartRef.current.startX,
        t.clientY - dragStartRef.current.startY,
        inlineZoom
      );
      setInlinePan(next);
    }
  };

  const handleTouchEnd = (event) => {
    if (event.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (event.touches.length === 0) {
      dragStartRef.current = null;
    }
  };

  const handleMainImageClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (!activeView?.src || imageError) return;
    setIsZoomModalOpen(true);
  };

  const hasCustomOrZoomed =
    activeViewId !== "full" || customCrops.length > 0 || inlineZoom > 1;

  return (
    <div className="space-y-4">
      {/* Main Product Image Viewer */}
      <div
        ref={viewerRef}
        onClick={handleMainImageClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: inlineZoom > 1 ? "none" : "pan-y" }}
        className={`group relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#111111] aspect-square select-none ${
          inlineZoom > 1
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : activeView?.src && !imageError
            ? "cursor-zoom-in"
            : ""
        }`}
      >
        {activeView?.src && !imageError ? (
          <img
            src={activeView.src}
            alt={`${product?.title || "BloomCraft floral arrangement"} — ${
              activeView.label
            }`}
            draggable={false}
            onError={() => setImageError(true)}
            style={{
              transform: `translate3d(${inlinePan.x}px, ${inlinePan.y}px, 0) scale(${inlineZoom})`,
              transition: isDragging ? "none" : "transform 220ms ease-out",
            }}
            className="w-full h-full object-contain will-change-transform"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-[#1b1b1b] to-[#111111]">
            <span
              className="text-2xl text-[#D4AF37] mb-2"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              BloomCraft
            </span>
            <span className="text-xs uppercase tracking-[2px] text-gray-400">
              Image unavailable
            </span>
          </div>
        )}

        {/* Category Link Pill */}
        <Link
          to={categoryPath}
          onClick={(event) => event.stopPropagation()}
          className="absolute top-4 left-4 bg-[#D4AF37] text-black px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg hover:bg-[#e5c158] transition z-10"
        >
          {categoryLabel}
        </Link>

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleWishlist();
          }}
          disabled={updatingWishlist}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-4 right-4 w-11 h-11 rounded-full bg-black/75 backdrop-blur-md border border-[#D4AF37]/30 flex items-center justify-center hover:border-[#D4AF37] hover:scale-105 transition cursor-pointer disabled:opacity-60 z-10"
        >
          <FiHeart
            size={20}
            className={
              isWishlisted ? "text-[#D4AF37] fill-[#D4AF37]" : "text-white"
            }
          />
        </button>

        {/* Subtle Zoom Hint Pill */}
        {activeView?.src && !imageError && (
          <span className="pointer-events-none absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-[#D4AF37]/30 text-[11px] font-medium text-[#D4AF37] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition">
            {inlineZoom > 1 ? "Drag to pan" : "Click to zoom full screen"}
          </span>
        )}
      </div>

      {/* Viewer Toolbar: Inline Zoom, Full Screen & Crop Detail */}
      {originalSrc && !imageError && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-black/45 border border-[#D4AF37]/20 backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateInlineZoom(inlineZoom - 0.5)}
              disabled={inlineZoom <= MIN_INLINE_ZOOM}
              aria-label="Zoom out preview"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center text-sm font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              −
            </button>

            <span className="px-2 text-xs font-semibold text-[#D4AF37] min-w-[46px] text-center">
              {Math.round(inlineZoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => updateInlineZoom(inlineZoom + 0.5)}
              disabled={inlineZoom >= MAX_INLINE_ZOOM}
              aria-label="Zoom in preview"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center text-sm font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              +
            </button>

            {inlineZoom > 1 && (
              <button
                type="button"
                onClick={resetInlineZoom}
                className="ml-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-gray-300 hover:text-[#D4AF37] transition cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsZoomModalOpen(true)}
              className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-medium text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer"
            >
              Full Screen
            </button>

            <button
              type="button"
              onClick={() => setIsCropModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition cursor-pointer"
            >
              Crop Detail
            </button>
          </div>
        </div>
      )}

      {/* Detail Crop & View Thumbnails Strip */}
      {views.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-[2px] text-gray-400">
              Detail Views
            </span>

            {hasCustomOrZoomed && (
              <button
                type="button"
                onClick={handleResetAllViews}
                className="text-[11px] text-[#D4AF37] hover:underline cursor-pointer"
              >
                Reset to Full View
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
            {views.map((view) => {
              const isSelected = view.id === activeView?.id;
              return (
                <div key={view.id} className="relative group/thumb">
                  <button
                    type="button"
                    onClick={() => handleSelectView(view.id)}
                    aria-label={`Show ${view.label}`}
                    className={`w-full flex flex-col items-center rounded-xl overflow-hidden border bg-[#161616] transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/35 shadow-[0_6px_20px_rgba(212,175,55,0.25)]"
                        : "border-white/15 opacity-80 hover:opacity-100 hover:border-[#D4AF37]/50"
                    }`}
                  >
                    <div className="w-full aspect-square overflow-hidden bg-[#101010]">
                      <img
                        src={view.thumbSrc || view.src}
                        alt={`${product?.title || "Product"} ${view.label}`}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-105"
                      />
                    </div>
                    <span
                      className={`w-full px-1.5 py-1 text-[10px] font-medium truncate text-center ${
                        isSelected ? "text-[#D4AF37]" : "text-gray-300"
                      }`}
                    >
                      {view.label}
                    </span>
                  </button>

                  {view.isCustom && (
                    <button
                      type="button"
                      onClick={(event) => handleRemoveCustomCrop(event, view.id)}
                      aria-label={`Remove ${view.label}`}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/90 border border-white/25 text-white text-[10px] flex items-center justify-center hover:border-red-400 hover:text-red-400 transition cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}

            {originalSrc && !imageError && (
              <button
                type="button"
                onClick={() => setIsCropModalOpen(true)}
                aria-label="Create custom detail crop"
                className="flex flex-col items-center justify-center aspect-square rounded-xl border border-dashed border-[#D4AF37]/40 bg-[#D4AF37]/[0.05] text-[#D4AF37] hover:bg-[#D4AF37]/15 hover:border-[#D4AF37] transition cursor-pointer p-2 text-center"
              >
                <span className="text-lg leading-none mb-1">+</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  Crop
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen Zoom Viewer Modal */}
      <ImageZoomModal
        isOpen={isZoomModalOpen}
        onClose={() => setIsZoomModalOpen(false)}
        views={views}
        activeViewId={activeView?.id}
        onSelectView={handleSelectView}
        onOpenCropModal={() => setIsCropModalOpen(true)}
        productTitle={product?.title}
      />

      {/* Interactive Crop Studio Modal (react-easy-crop) */}
      <ImageCropModal
        isOpen={isCropModalOpen}
        onClose={() => setIsCropModalOpen(false)}
        originalImageSrc={originalSrc}
        productTitle={product?.title}
        hasPotOrVase={hasPotOrVase}
        onApplyCrop={handleApplyCustomCrop}
      />
    </div>
  );
};

export default ProductImageViewer;
