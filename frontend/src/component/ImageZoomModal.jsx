import { useCallback, useEffect, useRef, useState } from "react";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

const clampZoom = (value) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));

const ImageZoomModal = ({
  isOpen,
  onClose,
  views,
  activeViewId,
  onSelectView,
  onOpenCropModal,
  productTitle,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef(null);
  const dragStartRef = useRef(null);
  const didDragRef = useRef(false);
  const pinchStartRef = useRef(null);

  const activeView =
    views.find((v) => v.id === activeViewId) || views[0] || null;

  const clampPan = useCallback((nextX, nextY, targetZoom) => {
    if (targetZoom <= 1 || !stageRef.current) {
      return { x: 0, y: 0 };
    }
    const rect = stageRef.current.getBoundingClientRect();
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

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Lock background page scroll while modal is open and support Escape key
  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "+" || event.key === "=") {
        updateZoom(zoom + 0.5);
      } else if (event.key === "-") {
        updateZoom(zoom - 0.5);
      } else if (event.key === "0") {
        handleReset();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, updateZoom, handleReset, zoom]);

  // Desktop mouse-wheel zoom with non-passive listener to avoid page scrolling
  useEffect(() => {
    const stage = stageRef.current;
    if (!isOpen || !stage) return undefined;

    const handleWheel = (event) => {
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.25 : -0.25;
      setZoom((prevZoom) => {
        const nextZoom = clampZoom(prevZoom + delta);
        setPan((prevPan) => clampPan(prevPan.x, prevPan.y, nextZoom));
        return nextZoom;
      });
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [isOpen, clampPan]);

  if (!isOpen || !activeView) return null;

  const handleMouseDown = (event) => {
    if (zoom <= 1) return;
    event.preventDefault();
    setIsDragging(true);
    didDragRef.current = false;
    dragStartRef.current = {
      startX: event.clientX - pan.x,
      startY: event.clientY - pan.y,
    };
  };

  const handleMouseMove = (event) => {
    if (!isDragging || !dragStartRef.current) return;
    didDragRef.current = true;
    const next = clampPan(
      event.clientX - dragStartRef.current.startX,
      event.clientY - dragStartRef.current.startY,
      zoom
    );
    setPan(next);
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

    if (event.touches.length === 1 && zoom > 1) {
      const t = event.touches[0];
      didDragRef.current = false;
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
        const scaleRatio = dist / pinchStartRef.current.distance;
        const nextZoom = clampZoom(pinchStartRef.current.startZoom * scaleRatio);
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
      }
      return;
    }

    if (event.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const t = event.touches[0];
      didDragRef.current = true;
      const next = clampPan(
        t.clientX - dragStartRef.current.startX,
        t.clientY - dragStartRef.current.startY,
        zoom
      );
      setPan(next);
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

  const handleSelectThumbnail = (viewId) => {
    onSelectView(viewId);
    handleReset();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productTitle || "Product"} zoom image viewer`}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col select-none"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#D4AF37]/20 bg-black/60">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[2.5px] text-[#D4AF37] font-semibold">
            {activeView.label}
          </p>
          {productTitle && (
            <h2
              className="text-sm sm:text-base text-white font-semibold truncate"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              {productTitle}
            </h2>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-[#D4AF37]/30 bg-black/70 px-1 py-1">
            <button
              type="button"
              onClick={() => updateZoom(zoom - 0.5)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:text-[#D4AF37] hover:bg-white/10 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              −
            </button>

            <span className="px-2.5 text-xs font-semibold text-[#D4AF37] min-w-[52px] text-center">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => updateZoom(zoom + 0.5)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:text-[#D4AF37] hover:bg-white/10 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            className="px-3.5 py-2 rounded-full border border-white/20 bg-white/5 text-xs font-medium text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Reset Zoom
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCropModal();
            }}
            className="px-3.5 py-2 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition cursor-pointer"
          >
            Crop Detail
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="w-9 h-9 rounded-full border border-white/20 bg-white/10 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center transition cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Interactive Zoom & Pan Canvas */}
      <div
        ref={stageRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={() => updateZoom(zoom > 1 ? 1 : 2)}
        onClick={(event) => {
          if (
            event.target === stageRef.current &&
            zoom === 1 &&
            !didDragRef.current
          ) {
            onClose();
          }
        }}
        style={{ touchAction: "none" }}
        className={`relative flex-1 overflow-hidden flex items-center justify-center p-4 sm:p-8 ${
          zoom > 1
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-zoom-in"
        }`}
      >
        <img
          src={activeView.src}
          alt={`${productTitle || "Product"} — ${activeView.label}`}
          draggable={false}
          onClick={(event) => {
            event.stopPropagation();
            if (!didDragRef.current && zoom === 1) {
              updateZoom(2);
            }
          }}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transition: isDragging ? "none" : "transform 160ms ease-out",
          }}
          className="max-h-full max-w-full object-contain rounded-xl shadow-[0_20px_70px_rgba(0,0,0,0.8)] will-change-transform"
        />

        <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/70 border border-white/10 text-[11px] text-gray-300 whitespace-nowrap">
          {zoom > 1
            ? "Drag to pan · Scroll or pinch to zoom"
            : "Scroll, pinch, or click image to zoom"}
        </p>
      </div>

      {/* View Switcher Thumbnails */}
      {views.length > 1 && (
        <div className="border-t border-[#D4AF37]/20 bg-black/75 px-4 py-3 overflow-x-auto">
          <div className="flex items-center justify-start sm:justify-center gap-2.5 max-w-4xl mx-auto">
            {views.map((view) => {
              const isSelected = view.id === activeView.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => handleSelectThumbnail(view.id)}
                  className={`shrink-0 flex items-center gap-2 pr-3 pl-1.5 py-1.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-white/15 bg-white/[0.03] text-gray-300 hover:border-[#D4AF37]/50"
                  }`}
                >
                  <img
                    src={view.thumbSrc || view.src}
                    alt={view.label}
                    className="w-10 h-10 rounded-lg object-cover bg-[#181818]"
                  />
                  <span className="text-xs font-medium whitespace-nowrap">
                    {view.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageZoomModal;
