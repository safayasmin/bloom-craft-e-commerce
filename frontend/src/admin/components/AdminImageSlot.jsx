import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

const AdminImageSlot = ({
  label,
  shortTitle,
  required = false,
  previewUrl,
  onSelectFile,
  onRemove,
  canRemove = false,
  removeLabel = "Remove",
}) => {
  const fileInputRef = useRef(null);
  const cropStageRef = useRef(null);
  const dragStartRef = useRef(null);

  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [modalZoom, setModalZoom] = useState(1);
  const [modalPan, setModalPan] = useState({ x: 0, y: 0 });
  const [isDraggingZoom, setIsDraggingZoom] = useState(false);

  const [isCropOpen, setIsCropOpen] = useState(false);
  const [cropSourceUrl, setCropSourceUrl] = useState("");
  const [pendingRawFile, setPendingRawFile] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropPan, setCropPan] = useState({ x: 0, y: 0 });
  const [cropAspect, setCropAspect] = useState("1:1");
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [cropNaturalSize, setCropNaturalSize] = useState({ width: 0, height: 0 });
  const [applyingCrop, setApplyingCrop] = useState(false);

  useEffect(() => {
    return () => {
      if (cropSourceUrl.startsWith("blob:")) {
        URL.revokeObjectURL(cropSourceUrl);
      }
    };
  }, [cropSourceUrl]);

  useEffect(() => {
    if (!isZoomOpen && !isCropOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e) => {
      if (e.key === "Escape") {
        setIsZoomOpen(false);
        setIsCropOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isZoomOpen, isCropOpen]);

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      event.target.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPendingRawFile(file);
    setCropSourceUrl(objectUrl);
    setCropZoom(1);
    setCropPan({ x: 0, y: 0 });
    setCropAspect("1:1");
    setIsCropOpen(true);
    event.target.value = "";
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const openZoomModal = (e) => {
    e.stopPropagation();
    setModalZoom(1);
    setModalPan({ x: 0, y: 0 });
    setIsZoomOpen(true);
  };

  const openCropModal = (e) => {
    e.stopPropagation();
    if (!previewUrl) return;
    setPendingRawFile(null);
    setCropSourceUrl(previewUrl);
    setCropZoom(1);
    setCropPan({ x: 0, y: 0 });
    setCropAspect("1:1");
    setIsCropOpen(true);
  };

  const handleUseFullImage = () => {
    if (pendingRawFile) {
      onSelectFile(pendingRawFile);
    }
    setPendingRawFile(null);
    setIsCropOpen(false);
  };

  const clampPan = useCallback((x, y, zoomFactor, containerEl) => {
    if (zoomFactor <= 1 || !containerEl) return { x: 0, y: 0 };
    const rect = containerEl.getBoundingClientRect();
    const maxX = (rect.width * (zoomFactor - 1)) / 2;
    const maxY = (rect.height * (zoomFactor - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const handleApplyCrop = async () => {
    const activeCropImg = cropSourceUrl || previewUrl;
    if (!activeCropImg || !cropStageRef.current) return;

    setApplyingCrop(true);
    try {
      const img = new Image();
      if (/^https?:\/\//i.test(activeCropImg)) {
        const parsed = new URL(activeCropImg, window.location.origin);
        if (parsed.origin !== window.location.origin) {
          img.crossOrigin = "anonymous";
        }
      }

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Could not load image for cropping."));
        img.src = activeCropImg;
      });

      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const stageRect = cropStageRef.current.getBoundingClientRect();

      const scaleBase = Math.min(stageRect.width / natW, stageRect.height / natH);
      const renderedW = natW * scaleBase * cropZoom;
      const renderedH = natH * scaleBase * cropZoom;

      const imgLeft = (stageRect.width - renderedW) / 2 + cropPan.x;
      const imgTop = (stageRect.height - renderedH) / 2 + cropPan.y;

      const sx = Math.max(0, ((0 - imgLeft) / renderedW) * natW);
      const sy = Math.max(0, ((0 - imgTop) / renderedH) * natH);
      const sw = Math.min(natW - sx, (stageRect.width / renderedW) * natW);
      const sh = Math.min(natH - sy, (stageRect.height / renderedH) * natH);

      const canvas = document.createElement("canvas");
      const maxOut = 1200;
      const outScale = Math.min(1, maxOut / Math.max(sw, sh, 1));
      canvas.width = Math.max(1, Math.round(sw * outScale));
      canvas.height = Math.max(1, Math.round(sh * outScale));

      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.92)
      );
      if (!blob) throw new Error("Failed to export cropped image.");

      const croppedFile = new File(
        [blob],
        `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-crop.webp`,
        { type: "image/webp" }
      );
      onSelectFile(croppedFile);
      setPendingRawFile(null);
      toast.success(`${label} cropped`);
      setIsCropOpen(false);
    } catch (error) {
      console.error("Admin crop failed:", error);
      if (pendingRawFile) {
        onSelectFile(pendingRawFile);
        setPendingRawFile(null);
        setIsCropOpen(false);
      } else {
        toast.error("Unable to crop this image.");
      }
    } finally {
      setApplyingCrop(false);
    }
  };

  const cropAspectStyle =
    cropAspect === "4:3"
      ? "4 / 3"
      : cropAspect === "3:4"
      ? "3 / 4"
      : cropAspect === "original" && cropNaturalSize.width > 0
      ? `${cropNaturalSize.width} / ${cropNaturalSize.height}`
      : "1 / 1";

  return (
    <div className="flex flex-col space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={openFilePicker}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openFilePicker();
          }
        }}
        className="group relative rounded-2xl border border-dashed border-[#D4AF37]/40 bg-[#1b1611] hover:border-[#D4AF37] transition flex flex-col items-center justify-center min-h-[205px] p-2.5 cursor-pointer overflow-hidden"
      >
        {required && (
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-3 text-red-400 text-xs font-bold z-10"
          >
            *
          </span>
        )}

        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt={`${label} preview`}
              className="w-full h-40 object-contain rounded-xl"
            />
            <span className="mt-2 text-[10px] uppercase tracking-[1.5px] text-[#D4AF37] font-semibold text-center">
              {shortTitle || label}
            </span>
          </>
        ) : (
          <div className="text-center space-y-1.5 px-2">
            <p className="text-lg font-serif tracking-[2px] text-[#D4AF37]/90 group-hover:text-[#D4AF37] transition">
              ADD
            </p>
            <p className="text-[10px] uppercase tracking-[1.5px] text-gray-400 font-semibold">
              {shortTitle || label}
            </p>
          </div>
        )}
      </div>

      {previewUrl && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={openCropModal}
            className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition cursor-pointer"
          >
            Crop
          </button>

          <button
            type="button"
            onClick={openZoomModal}
            className="px-2.5 py-1 rounded-lg border border-white/15 bg-[#1b1611] text-[11px] text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer"
          >
            Fullscreen
          </button>

          {canRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove?.();
              }}
              className="px-2.5 py-1 rounded-lg border border-red-500/35 text-[11px] text-red-400 hover:bg-red-500/10 transition cursor-pointer"
            >
              {removeLabel}
            </button>
          )}
        </div>
      )}

      {isZoomOpen && previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-lg flex flex-col select-none"
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#D4AF37]/20 bg-black/70">
            <span className="text-sm font-semibold text-[#D4AF37]">
              {label} — Preview ({Math.round(modalZoom * 100)}%)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, Number((modalZoom - 0.5).toFixed(2)));
                  setModalZoom(next);
                  if (next === 1) setModalPan({ x: 0, y: 0 });
                }}
                disabled={modalZoom <= 1}
                className="w-8 h-8 rounded-full border border-white/20 text-white hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalZoom(1);
                  setModalPan({ x: 0, y: 0 });
                }}
                className="px-3 py-1 rounded-full border border-white/20 text-xs text-gray-200 hover:border-[#D4AF37] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() =>
                  setModalZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))
                }
                disabled={modalZoom >= 3}
                className="w-8 h-8 rounded-full border border-white/20 text-white hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                className="w-8 h-8 rounded-full border border-white/20 text-white hover:border-[#D4AF37] cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div
            onMouseDown={(e) => {
              if (modalZoom <= 1) return;
              setIsDraggingZoom(true);
              dragStartRef.current = {
                x: e.clientX - modalPan.x,
                y: e.clientY - modalPan.y,
              };
            }}
            onMouseMove={(e) => {
              if (!isDraggingZoom || !dragStartRef.current) return;
              setModalPan({
                x: e.clientX - dragStartRef.current.x,
                y: e.clientY - dragStartRef.current.y,
              });
            }}
            onMouseUp={() => {
              setIsDraggingZoom(false);
              dragStartRef.current = null;
            }}
            onMouseLeave={() => {
              setIsDraggingZoom(false);
              dragStartRef.current = null;
            }}
            className={`flex-1 overflow-hidden flex items-center justify-center p-6 ${
              modalZoom > 1 ? "cursor-grab" : "cursor-default"
            }`}
          >
            <img
              src={previewUrl}
              alt={`${label} fullscreen`}
              draggable={false}
              style={{
                transform: `translate3d(${modalPan.x}px, ${modalPan.y}px, 0) scale(${modalZoom})`,
                transition: isDraggingZoom ? "none" : "transform 160ms ease-out",
              }}
              className="max-h-full max-w-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {isCropOpen && (cropSourceUrl || previewUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl bg-[#111] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#D4AF37]">
                Crop {label}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPendingRawFile(null);
                  setIsCropOpen(false);
                }}
                className="w-8 h-8 rounded-full border border-white/20 text-white hover:border-[#D4AF37] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex justify-center bg-[#080808] rounded-xl p-3">
              <div
                ref={cropStageRef}
                onMouseDown={(e) => {
                  if (cropZoom <= 1) return;
                  e.preventDefault();
                  setIsDraggingCrop(true);
                  dragStartRef.current = {
                    x: e.clientX - cropPan.x,
                    y: e.clientY - cropPan.y,
                  };
                }}
                onMouseMove={(e) => {
                  if (!isDraggingCrop || !dragStartRef.current) return;
                  setCropPan(
                    clampPan(
                      e.clientX - dragStartRef.current.x,
                      e.clientY - dragStartRef.current.y,
                      cropZoom,
                      cropStageRef.current
                    )
                  );
                }}
                onMouseUp={() => {
                  setIsDraggingCrop(false);
                  dragStartRef.current = null;
                }}
                onMouseLeave={() => {
                  setIsDraggingCrop(false);
                  dragStartRef.current = null;
                }}
                style={{ aspectRatio: cropAspectStyle, width: "min(100%, 340px)" }}
                className="relative overflow-hidden rounded-lg border-2 border-[#D4AF37] bg-black select-none cursor-grab"
              >
                <img
                  src={cropSourceUrl || previewUrl}
                  alt={`Crop ${label}`}
                  draggable={false}
                  onLoad={(e) =>
                    setCropNaturalSize({
                      width: e.currentTarget.naturalWidth,
                      height: e.currentTarget.naturalHeight,
                    })
                  }
                  style={{
                    transform: `translate3d(${cropPan.x}px, ${cropPan.y}px, 0) scale(${cropZoom})`,
                    transition: isDraggingCrop ? "none" : "transform 120ms ease-out",
                  }}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Zoom ({Math.round(cropZoom * 100)}%)
                </label>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={cropZoom}
                  onChange={(e) => {
                    const nextZoom = Number(e.target.value);
                    setCropZoom(nextZoom);
                    setCropPan((prev) =>
                      clampPan(prev.x, prev.y, nextZoom, cropStageRef.current)
                    );
                  }}
                  className="w-full accent-[#D4AF37]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {["1:1", "4:3", "3:4", "original"].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setCropAspect(ratio)}
                    className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                      cropAspect === ratio
                        ? "border-[#D4AF37] bg-[#D4AF37] text-black font-semibold"
                        : "border-white/20 text-gray-300"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setCropZoom(1);
                  setCropPan({ x: 0, y: 0 });
                  setCropAspect("1:1");
                }}
                className="px-4 py-2 rounded-lg border border-white/20 text-xs text-gray-300 cursor-pointer"
              >
                Reset
              </button>

              <div className="flex flex-wrap gap-2">
                {pendingRawFile && (
                  <button
                    type="button"
                    onClick={handleUseFullImage}
                    className="px-4 py-2 rounded-lg border border-[#D4AF37]/40 text-xs text-[#D4AF37] hover:bg-[#D4AF37]/15 cursor-pointer"
                  >
                    Use Full Image
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleApplyCrop}
                  disabled={applyingCrop}
                  className="px-5 py-2 rounded-lg bg-[#D4AF37] text-black font-semibold text-xs hover:bg-[#c19a2b] cursor-pointer disabled:opacity-60"
                >
                  {applyingCrop ? "Applying..." : "Apply Crop"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminImageSlot;
