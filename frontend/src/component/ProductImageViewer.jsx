import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiX } from "./Icons";
import { resolveProductImageUrl } from "../services/productApi";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const HOVER_ZOOM = 2.25;
const DOUBLE_TAP_ZOOM = 2.5;
const ZOOM_STEP = 0.5;

const clampZoom = (value) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));

const ProductImageViewer = ({
  product,
  rawStock = null,
  hasFiniteStock = false,
  isOutOfStock = false,
  flowerCount = null,
}) => {
  const [failedUrls, setFailedUrls] = useState({});
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Desktop hover + pan/zoom state
  const [isHovering, setIsHovering] = useState(false);
  const [hoverOrigin, setHoverOrigin] = useState({ x: 50, y: 50 });
  const [manualZoom, setManualZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Mobile fullscreen zoom modal state
  const [mobileZoomOpen, setMobileZoomOpen] = useState(false);
  const [mobileZoomScale, setMobileZoomScale] = useState(MIN_ZOOM);
  const [mobileZoomOrigin, setMobileZoomOrigin] = useState({ x: 50, y: 50 });
  const [mobilePan, setMobilePan] = useState({ x: 0, y: 0 });
  const [isMobileInteracting, setIsMobileInteracting] = useState(false);

  const desktopViewerRef = useRef(null);
  const dragStartRef = useRef(null);
  const mobileCarouselRef = useRef(null);
  const mobileZoomImgRef = useRef(null);
  const mobileDragStartRef = useRef(null);
  const mobilePinchRef = useRef(null);
  const lastTapTimeRef = useRef(0);
  const scrollTickRef = useRef(false);

  const rawGallery = useMemo(() => {
    const entries = [];
    const seen = new Set();

    const pushEntry = (angle, label, rawUrl) => {
      const resolved = resolveProductImageUrl(rawUrl);
      if (!resolved || seen.has(resolved)) return;
      seen.add(resolved);
      entries.push({ angle, label, url: resolved });
    };

    if (Array.isArray(product?.images) && product.images.length > 0) {
      for (const item of product.images) {
        if (!item) continue;
        pushEntry(
          item.angle || "view",
          item.label || "Product View",
          item.url
        );
      }
    }

    pushEntry("front", "Front View", product?.img);
    pushEntry("side", "Side View", product?.side_image);
    pushEntry("back", "Back View", product?.back_image);

    return entries;
  }, [product]);

  const gallery = useMemo(
    () => rawGallery.filter((item) => !failedUrls[item.url]),
    [rawGallery, failedUrls]
  );

  const safeIndex =
    gallery.length > 0 ? Math.min(selectedIndex, gallery.length - 1) : 0;
  const activeImage = gallery[safeIndex] || null;
  const imageSrc = activeImage?.url || "";

  const markUrlFailed = (url) => {
    if (!url) return;
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const clampPan = useCallback((nextX, nextY, targetZoom) => {
    if (targetZoom <= MIN_ZOOM || !desktopViewerRef.current) {
      return { x: 0, y: 0 };
    }
    const rect = desktopViewerRef.current.getBoundingClientRect();
    const maxOffsetX = (rect.width * (targetZoom - 1)) / 2;
    const maxOffsetY = (rect.height * (targetZoom - 1)) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  }, []);

  const resetDesktopZoom = useCallback(() => {
    setManualZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
    setHoverOrigin({ x: 50, y: 50 });
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  const handleSelectImage = (index) => {
    if (index === safeIndex) return;
    setSelectedIndex(index);
    resetDesktopZoom();
  };

  // Lock body scroll while mobile full-screen modal is open
  useEffect(() => {
    document.body.style.overflow = mobileZoomOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileZoomOpen]);

  // Mouse-wheel zoom on desktop image when user zooms in/out deliberately
  useEffect(() => {
    const container = desktopViewerRef.current;
    if (!container || !imageSrc) return undefined;

    const handleWheel = (event) => {
      if (event.deltaY > 0 && manualZoom <= MIN_ZOOM) {
        return;
      }
      event.preventDefault();
      const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
      const nextZoom = clampZoom(manualZoom + delta);
      setManualZoom(nextZoom);
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [imageSrc, manualZoom, clampPan]);

  const handleDesktopMouseMove = (event) => {
    if (isDragging && dragStartRef.current && manualZoom > MIN_ZOOM) {
      setPan(
        clampPan(
          event.clientX - dragStartRef.current.startX,
          event.clientY - dragStartRef.current.startY,
          manualZoom
        )
      );
      return;
    }

    if (!desktopViewerRef.current || manualZoom > MIN_ZOOM) return;
    const rect = desktopViewerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setHoverOrigin({ x, y });
  };

  const handleDesktopMouseDown = (event) => {
    if (manualZoom <= MIN_ZOOM) return;
    event.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      startX: event.clientX - pan.x,
      startY: event.clientY - pan.y,
    };
  };

  const stopDesktopDrag = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleDesktopMouseLeave = () => {
    setIsHovering(false);
    stopDesktopDrag();
    if (manualZoom <= MIN_ZOOM) {
      setHoverOrigin({ x: 50, y: 50 });
    }
  };

  const effectiveDesktopZoom =
    manualZoom > MIN_ZOOM ? manualZoom : isHovering ? HOVER_ZOOM : MIN_ZOOM;

  // Mobile carousel helpers
  const handleMobileScroll = () => {
    const car = mobileCarouselRef.current;
    if (!car || scrollTickRef.current) return;
    scrollTickRef.current = true;
    requestAnimationFrame(() => {
      if (car.offsetWidth > 0) {
        const idx = Math.round(car.scrollLeft / car.offsetWidth);
        if (idx >= 0 && idx < gallery.length) {
          setSelectedIndex(idx);
        }
      }
      scrollTickRef.current = false;
    });
  };

  const goToMobileSlide = (idx) => {
    const car = mobileCarouselRef.current;
    if (!car) return;
    setSelectedIndex(idx);
    car.scrollTo({ left: car.offsetWidth * idx, behavior: "smooth" });
  };

  const resetMobileZoom = () => {
    setMobileZoomScale(MIN_ZOOM);
    setMobileZoomOrigin({ x: 50, y: 50 });
    setMobilePan({ x: 0, y: 0 });
    setIsMobileInteracting(false);
    mobileDragStartRef.current = null;
    mobilePinchRef.current = null;
  };

  const openMobileZoom = (index) => {
    setSelectedIndex(index);
    resetMobileZoom();
    setMobileZoomOpen(true);
  };

  const closeMobileZoom = () => {
    setMobileZoomOpen(false);
    resetMobileZoom();
  };

  const handleMobileTouchStart = (event) => {
    if (event.touches.length === 2) {
      const [t1, t2] = event.touches;
      mobilePinchRef.current = {
        distance: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
        startZoom: mobileZoomScale,
      };
      mobileDragStartRef.current = null;
      setIsMobileInteracting(true);
      return;
    }

    if (event.touches.length === 1 && mobileZoomScale > MIN_ZOOM) {
      const t = event.touches[0];
      mobileDragStartRef.current = {
        startX: t.clientX - mobilePan.x,
        startY: t.clientY - mobilePan.y,
      };
      setIsMobileInteracting(true);
    }
  };

  const handleMobileTouchMove = (event) => {
    if (event.touches.length === 2 && mobilePinchRef.current) {
      const [t1, t2] = event.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (mobilePinchRef.current.distance > 0) {
        const nextScale = clampZoom(
          mobilePinchRef.current.startZoom *
            (dist / mobilePinchRef.current.distance)
        );
        setMobileZoomScale(nextScale);
        if (nextScale <= MIN_ZOOM) {
          setMobilePan({ x: 0, y: 0 });
        }
      }
      return;
    }

    if (
      event.touches.length === 1 &&
      mobileDragStartRef.current &&
      mobileZoomScale > MIN_ZOOM
    ) {
      const t = event.touches[0];
      setMobilePan({
        x: t.clientX - mobileDragStartRef.current.startX,
        y: t.clientY - mobileDragStartRef.current.startY,
      });
    }
  };

  const handleMobileTouchEnd = (event) => {
    if (event.touches.length < 2) {
      mobilePinchRef.current = null;
    }
    if (event.touches.length === 0) {
      mobileDragStartRef.current = null;
      setIsMobileInteracting(false);
    }

    if (event.changedTouches.length !== 1) return;
    const now = event.timeStamp;
    const tapLength = now - lastTapTimeRef.current;
    lastTapTimeRef.current = now;

    if (tapLength > 0 && tapLength < 350) {
      event.preventDefault();
      if (mobileZoomScale > MIN_ZOOM) {
        resetMobileZoom();
      } else {
        const touch = event.changedTouches[0];
        const rect = mobileZoomImgRef.current?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          setMobileZoomOrigin({
            x: Math.max(0, Math.min(100, ((touch.clientX - rect.left) / rect.width) * 100)),
            y: Math.max(0, Math.min(100, ((touch.clientY - rect.top) / rect.height) * 100)),
          });
        }
        setMobileZoomScale(DOUBLE_TAP_ZOOM);
        setMobilePan({ x: 0, y: 0 });
      }
    }
  };

  return (
    <>
      {/* 1. DESKTOP VERTICAL THUMBNAILS */}
      <div className="hidden lg:flex flex-col gap-2.5 sticky top-28">
        {gallery.map((item, idx) => {
          const isSelected = idx === safeIndex;
          return (
            <button
              key={`${item.angle}-${item.url}`}
              type="button"
              onClick={() => handleSelectImage(idx)}
              aria-label={`Show ${item.label}`}
              aria-pressed={isSelected}
              className={`group relative overflow-hidden rounded-2xl border-2 transition-all duration-300 w-full aspect-[3/4] cursor-pointer ${
                isSelected
                  ? "border-[#D4AF37] bg-[#060A12] shadow-lg shadow-[#D4AF37]/20"
                  : "border-transparent bg-[#060A12] hover:border-[#D4AF37]/40"
              }`}
            >
              <img
                src={item.url}
                alt={`${product?.title || "Product"} - ${item.label}`}
                loading="lazy"
                onError={() => markUrlFailed(item.url)}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
            </button>
          );
        })}
      </div>

      {/* 2. MAIN IMAGE GALLERY (MOBILE CAROUSEL + DESKTOP ZOOM CONTAINER) */}
      <div className="relative w-full flex flex-col">
        {/* Floating Left Badges */}
        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 pointer-events-none">
          {isOutOfStock ? (
            <div className="bg-red-600/90 text-white text-[10px] font-black px-3 py-1 rounded-lg shadow-2xl tracking-[0.08em] uppercase">
              Out of Stock
            </div>
          ) : (
            hasFiniteStock &&
            rawStock > 0 &&
            rawStock <= 5 && (
              <div className="bg-[#D4AF37] text-[#080C15] text-[10px] font-black px-2.5 py-1 rounded-lg tracking-wide shadow-xl">
                Only {rawStock} left!
              </div>
            )
          )}

          {flowerCount && (
            <div className="bg-black/65 backdrop-blur-md border border-[#D4AF37]/30 text-[#F5E6B8] text-[10px] font-bold px-2.5 py-1 rounded-lg tracking-wide">
              {flowerCount} {flowerCount === 1 ? "Flower" : "Flowers"}
            </div>
          )}
        </div>

        {/* Floating Right Authentic Badge */}
        <div className="absolute top-3 right-3 z-20 pointer-events-none">
          <div className="bg-black/60 backdrop-blur-md border border-[#D4AF37]/25 text-white text-[10px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-lg">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-3.5 h-3.5 text-[#D4AF37]"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
                clipRule="evenodd"
              />
            </svg>
            100% Handcrafted
          </div>
        </div>

        {/* MOBILE: Swipeable Image Carousel */}
        <div className="lg:hidden relative w-full overflow-hidden bg-[#060A12]">
          <div
            ref={mobileCarouselRef}
            onScroll={handleMobileScroll}
            className="flex w-full overflow-x-auto snap-x snap-mandatory touch-pan-x [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {gallery.length > 0 ? (
              gallery.map((item, idx) => (
                <div
                  key={`${item.angle}-${item.url}`}
                  onClick={() => openMobileZoom(idx)}
                  className="w-full flex-shrink-0 snap-start snap-always cursor-pointer"
                  style={{ aspectRatio: "3 / 4" }}
                >
                  <img
                    src={item.url}
                    alt={`${product?.title || "BloomCraft product"} - ${item.label}`}
                    onError={() => markUrlFailed(item.url)}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
              ))
            ) : (
              <div
                className="w-full flex-shrink-0 flex flex-col items-center justify-center bg-[#060A12] text-center p-6"
                style={{ aspectRatio: "3 / 4" }}
              >
                <span
                  className="text-2xl text-[#D4AF37] mb-2"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  BloomCraft
                </span>
                <span className="text-xs uppercase tracking-[2px] text-neutral-400">
                  Image unavailable
                </span>
              </div>
            )}
          </div>

          {/* Mobile Slide Counter */}
          {gallery.length > 1 && (
            <div className="absolute bottom-3 right-3 z-10 bg-black/65 backdrop-blur-sm border border-[#D4AF37]/30 text-[#F5E6B8] text-[10px] font-bold px-2.5 py-1 rounded-full">
              {safeIndex + 1} / {gallery.length}
            </div>
          )}

          {gallery.length > 0 && (
            <div className="absolute bottom-3 left-3 z-10 bg-black/60 backdrop-blur-sm border border-[#D4AF37]/20 text-[#F5E6B8] text-[10px] font-semibold px-2.5 py-1 rounded-full pointer-events-none">
              Tap to zoom
            </div>
          )}
        </div>

        {/* MOBILE: Thumbnail Strip */}
        {gallery.length > 1 && (
          <div className="lg:hidden flex gap-2.5 overflow-x-auto px-4 py-3 bg-[#060A12] border-b border-white/5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {gallery.map((item, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={`${item.angle}-${item.url}`}
                  type="button"
                  onClick={() => goToMobileSlide(idx)}
                  aria-label={`View ${item.label}`}
                  className={`flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#D4AF37] scale-105 shadow-md shadow-[#D4AF37]/25"
                      : "border-white/10 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={item.url}
                    alt={`${product?.title || "Product"} ${item.label}`}
                    onError={() => markUrlFailed(item.url)}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* DESKTOP: Sticky Hover + Mouse-Position / Pan Zoom Container */}
        <div className="hidden lg:block sticky top-28 h-fit">
          <div
            ref={desktopViewerRef}
            onMouseEnter={() => setIsHovering(true)}
            onMouseMove={handleDesktopMouseMove}
            onMouseDown={handleDesktopMouseDown}
            onMouseUp={stopDesktopDrag}
            onMouseLeave={handleDesktopMouseLeave}
            style={{ aspectRatio: "3 / 4" }}
            className={`relative overflow-hidden rounded-[2.5rem] bg-[#060A12] border border-[#D4AF37]/20 shadow-2xl group select-none ${
              manualZoom > MIN_ZOOM
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : "cursor-crosshair"
            }`}
          >
            {imageSrc ? (
              <img
                key={imageSrc}
                src={imageSrc}
                alt={`${product?.title || "BloomCraft floral arrangement"} - ${
                  activeImage?.label || "Front View"
                }`}
                draggable={false}
                onError={() => markUrlFailed(imageSrc)}
                style={{
                  transformOrigin:
                    manualZoom > MIN_ZOOM
                      ? "center center"
                      : `${hoverOrigin.x}% ${hoverOrigin.y}%`,
                  transform:
                    manualZoom > MIN_ZOOM
                      ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${manualZoom})`
                      : `scale(${effectiveDesktopZoom})`,
                  transition: isDragging
                    ? "none"
                    : "transform 200ms ease-out, opacity 200ms ease-out",
                }}
                className="w-full h-full object-cover will-change-transform"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-[#080C15] to-[#060A12]">
                <span
                  className="text-3xl text-[#D4AF37] mb-2"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  BloomCraft
                </span>
                <span className="text-xs uppercase tracking-[2px] text-neutral-400">
                  Image unavailable
                </span>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[#080C15]/70 via-transparent to-transparent opacity-0 group-hover:opacity-60 transition-opacity duration-500 pointer-events-none" />

            {/* Desktop Pan/Zoom Controls */}
            {imageSrc && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onMouseEnter={(e) => e.stopPropagation()}
                className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-black/70 backdrop-blur-md px-2 py-1 shadow-xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    const next = clampZoom(manualZoom - ZOOM_STEP);
                    setManualZoom(next);
                    setPan((prev) => clampPan(prev.x, prev.y, next));
                  }}
                  disabled={manualZoom <= MIN_ZOOM}
                  aria-label="Zoom out"
                  className="w-7 h-7 rounded-full text-white hover:text-[#D4AF37] text-sm font-bold flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={resetDesktopZoom}
                  disabled={manualZoom <= MIN_ZOOM}
                  aria-label="Reset zoom"
                  className="px-2 h-7 text-[11px] font-bold text-[#F5E6B8] hover:text-[#D4AF37] transition cursor-pointer disabled:cursor-default"
                >
                  {Math.round(effectiveDesktopZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = clampZoom(manualZoom + ZOOM_STEP);
                    setManualZoom(next);
                    setPan((prev) => clampPan(prev.x, prev.y, next));
                  }}
                  disabled={manualZoom >= MAX_ZOOM}
                  aria-label="Zoom in"
                  className="w-7 h-7 rounded-full text-white hover:text-[#D4AF37] text-sm font-bold flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE FULL-SCREEN ZOOM MODAL */}
      {mobileZoomOpen && imageSrc && (
        <div
          className="fixed inset-0 z-[9999] bg-[#060A12]/98 backdrop-blur-xl flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen product image viewer"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between px-4 py-3.5 bg-gradient-to-b from-black/85 to-transparent relative z-10 border-b border-white/5">
            <span className="text-[#F5E6B8] font-bold uppercase tracking-widest text-[11px] truncate max-w-[60%]">
              {product?.title || "BloomCraft"}
            </span>
            <div className="flex items-center gap-2">
              {mobileZoomScale > MIN_ZOOM && (
                <button
                  type="button"
                  onClick={resetMobileZoom}
                  className="px-3 h-9 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-[11px] font-bold uppercase tracking-wider active:scale-95 transition cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={closeMobileZoom}
                aria-label="Close zoom viewer"
                className="w-9 h-9 flex items-center justify-center bg-white/10 border border-white/15 rounded-full text-white active:scale-90 transition cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
          </div>

          {/* Modal Zoomable Image Area */}
          <div
            onTouchStart={handleMobileTouchStart}
            onTouchMove={handleMobileTouchMove}
            onTouchEnd={handleMobileTouchEnd}
            onDoubleClick={() => {
              if (mobileZoomScale > MIN_ZOOM) {
                resetMobileZoom();
              } else {
                setMobileZoomScale(DOUBLE_TAP_ZOOM);
              }
            }}
            style={{ touchAction: "none" }}
            className="flex-1 overflow-hidden flex items-center justify-center w-full h-full p-2 select-none"
          >
            <img
              ref={mobileZoomImgRef}
              src={imageSrc}
              alt={`${product?.title || "Product"} fullscreen view`}
              draggable={false}
              style={{
                transformOrigin: `${mobileZoomOrigin.x}% ${mobileZoomOrigin.y}%`,
                transform: `translate3d(${mobilePan.x}px, ${mobilePan.y}px, 0) scale(${mobileZoomScale})`,
                transition: isMobileInteracting
                  ? "none"
                  : "transform 250ms ease-out",
              }}
              className="max-w-full max-h-full object-contain will-change-transform"
            />
          </div>

          {/* Footer Hint & Quick Controls */}
          <div className="pb-6 pt-2 px-4 flex items-center justify-center gap-3 relative z-10">
            <span className="bg-black/70 backdrop-blur-md border border-[#D4AF37]/25 px-4 py-2 rounded-full text-[#F5E6B8] text-[10px] font-bold tracking-widest uppercase shadow-2xl">
              {mobileZoomScale > MIN_ZOOM
                ? `${Math.round(mobileZoomScale * 100)}% · Drag or double-tap to reset`
                : "Double tap or pinch to zoom"}
            </span>
          </div>
        </div>
      )}
    </>
  );
};

export default ProductImageViewer;
