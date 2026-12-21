import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { FiHeart } from "./Icons";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const clampZoom = (value) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));

const ProductImageViewer = ({
  product,
  categoryLabel,
  categoryPath,
  isWishlisted,
  updatingWishlist,
  onToggleWishlist,
}) => {
  const [imageError, setImageError] = useState(false);
  const [imageAspect, setImageAspect] = useState(null);

  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const viewerRef = useRef(null);
  const dragStartRef = useRef(null);
  const pinchStartRef = useRef(null);

  const imageSrc = product?.img || "";

  const clampPan = useCallback((nextX, nextY, targetZoom) => {
    if (targetZoom <= MIN_ZOOM || !viewerRef.current) {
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

  const updateZoom = useCallback(
    (nextZoom) => {
      const clamped = clampZoom(nextZoom);
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan]
  );

  const resetZoom = useCallback(() => {
    setZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
  }, []);

  // Mouse-wheel zoom over viewer while allowing normal downward page scroll at 100%
  useEffect(() => {
    const container = viewerRef.current;
    if (!container || !imageSrc || imageError) return undefined;

    const handleWheel = (event) => {
      if (event.deltaY > 0 && zoom <= MIN_ZOOM) {
        return;
      }

      event.preventDefault();
      const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
      const nextZoom = clampZoom(zoom + delta);
      setZoom(nextZoom);
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [imageSrc, imageError, zoom, clampPan]);

  const handleImageLoad = (event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      setImageAspect(naturalWidth / naturalHeight);
    }
    setImageError(false);
  };

  const handleMouseDown = (event) => {
    if (zoom <= MIN_ZOOM) return;
    event.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      startX: event.clientX - pan.x,
      startY: event.clientY - pan.y,
    };
  };

  const handleMouseMove = (event) => {
    if (!isDragging || !dragStartRef.current) return;
    setPan(
      clampPan(
        event.clientX - dragStartRef.current.startX,
        event.clientY - dragStartRef.current.startY,
        zoom
      )
    );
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
        startZoom: zoom,
      };
      dragStartRef.current = null;
      return;
    }

    if (event.touches.length === 1 && zoom > MIN_ZOOM) {
      const t = event.touches[0];
      dragStartRef.current = {
        startX: t.clientX - pan.x,
        startY: t.clientY - pan.y,
      };
    }
  };

  const handleTouchMove = (event) => {
    if (event.touches.length === 2 && pinchStartRef.current) {
      const [t1, t2] = event.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (pinchStartRef.current.distance > 0) {
        const nextZoom = clampZoom(
          pinchStartRef.current.startZoom *
            (dist / pinchStartRef.current.distance)
        );
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
      }
      return;
    }

    if (event.touches.length === 1 && dragStartRef.current && zoom > MIN_ZOOM) {
      const t = event.touches[0];
      setPan(
        clampPan(
          t.clientX - dragStartRef.current.startX,
          t.clientY - dragStartRef.current.startY,
          zoom
        )
      );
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

  const aspectValue = imageAspect || 4 / 5;
  const containerStyle = {
    aspectRatio: `${aspectValue}`,
    width: `min(100%, calc(68vh * ${aspectValue}))`,
  };

  return (
    <div className="space-y-4">
      {/* Main Product Image Container */}
      <div className="w-full flex justify-center">
        <div
          ref={viewerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDragging}
          onMouseLeave={stopDragging}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onDoubleClick={() => updateZoom(zoom > MIN_ZOOM ? MIN_ZOOM : 2)}
          style={{
            ...containerStyle,
            touchAction: zoom > MIN_ZOOM ? "none" : "pan-y",
          }}
          className={`relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#111111] select-none ${
            zoom > MIN_ZOOM
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
          }`}
        >
          {imageSrc && !imageError ? (
            <img
              src={imageSrc}
              alt={product?.title || "BloomCraft floral arrangement"}
              draggable={false}
              onLoad={handleImageLoad}
              onError={() => setImageError(true)}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging ? "none" : "transform 200ms ease-out",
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
            onMouseDown={(event) => event.stopPropagation()}
            className="absolute top-4 left-4 bg-[#D4AF37] text-black px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg hover:bg-[#e5c158] transition z-10"
          >
            {categoryLabel}
          </Link>

          {/* Wishlist Toggle */}
          <button
            type="button"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={onToggleWishlist}
            disabled={updatingWishlist}
            aria-label={
              isWishlisted ? "Remove from wishlist" : "Add to wishlist"
            }
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-black/75 backdrop-blur-md border border-[#D4AF37]/30 flex items-center justify-center hover:border-[#D4AF37] hover:scale-105 transition cursor-pointer disabled:opacity-60 z-10"
          >
            <FiHeart
              size={20}
              className={
                isWishlisted ? "text-[#D4AF37] fill-[#D4AF37]" : "text-white"
              }
            />
          </button>
        </div>
      </div>

      {/* Simple Zoom Controls */}
      {imageSrc && !imageError && (
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/25 bg-black/50 backdrop-blur-md px-2 py-1.5">
            <button
              type="button"
              onClick={() => updateZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-full border border-white/10 bg-white/5 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center text-base font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              −
            </button>

            <button
              type="button"
              onClick={resetZoom}
              disabled={zoom === MIN_ZOOM}
              title={zoom > MIN_ZOOM ? "Reset zoom to 100%" : "Current zoom"}
              aria-label={
                zoom > MIN_ZOOM
                  ? `Zoom ${Math.round(zoom * 100)}%. Click to reset to 100%`
                  : "Zoom 100%"
              }
              className="px-3 h-8 rounded-full text-xs font-semibold text-[#D4AF37] min-w-[58px] text-center hover:bg-[#D4AF37]/10 transition cursor-pointer disabled:cursor-default disabled:hover:bg-transparent"
            >
              {Math.round(zoom * 100)}%
            </button>

            <button
              type="button"
              onClick={() => updateZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-full border border-white/10 bg-white/5 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center text-base font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductImageViewer;
