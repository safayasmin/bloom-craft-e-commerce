import { useCallback, useEffect, useState } from "react";
import Cropper from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import toast from "react-hot-toast";

import { getCroppedImageDataUrl } from "../utils/imageCropUtils";

const ASPECT_OPTIONS = [
  { id: "square", label: "1:1", value: 1 },
  { id: "portrait", label: "3:4", value: 3 / 4 },
  { id: "landscape", label: "4:3", value: 4 / 3 },
  { id: "original", label: "Original", value: null },
];

const ImageCropModal = ({
  isOpen,
  onClose,
  originalImageSrc,
  productTitle,
  hasPotOrVase,
  onApplyCrop,
}) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspectKey, setAspectKey] = useState("square");
  const [originalAspect, setOriginalAspect] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [label, setLabel] = useState("Flower Close-Up");
  const [applying, setApplying] = useState(false);

  const labelSuggestions = hasPotOrVase
    ? ["Flower Close-Up", "Petal Detail", "Pot / Vase Close-Up", "Custom Detail"]
    : ["Flower Close-Up", "Petal Detail", "Arrangement Detail", "Custom Detail"];

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleCropComplete = useCallback((_, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleMediaLoaded = useCallback((mediaSize) => {
    if (mediaSize?.naturalWidth && mediaSize?.naturalHeight) {
      setOriginalAspect(mediaSize.naturalWidth / mediaSize.naturalHeight);
    }
  }, []);

  const handleResetCrop = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setAspectKey("square");
  };

  const handleSaveCrop = async () => {
    if (!originalImageSrc || !croppedAreaPixels) {
      toast.error("Select a crop region first.");
      return;
    }

    setApplying(true);

    try {
      const dataUrl = await getCroppedImageDataUrl(
        originalImageSrc,
        croppedAreaPixels
      );

      onApplyCrop({
        label: label.trim() || "Custom Detail",
        src: dataUrl,
        thumbSrc: dataUrl,
        pixelCrop: croppedAreaPixels,
      });

      toast.success("Detail crop preview added");
      onClose();
    } catch (error) {
      console.error("Crop error:", error);
      toast.error("Unable to generate crop preview for this image.");
    } finally {
      setApplying(false);
    }
  };

  if (!isOpen || !originalImageSrc) return null;

  const selectedAspectOption = ASPECT_OPTIONS.find(
    (opt) => opt.id === aspectKey
  );
  const activeAspect =
    selectedAspectOption?.value === null
      ? originalAspect
      : selectedAspectOption?.value || 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Crop detail view for ${productTitle || "product"}`}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-3xl bg-[#141414] border border-[#D4AF37]/35 rounded-3xl overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.85)] flex flex-col max-h-[94vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-black/40">
          <div>
            <p className="text-[11px] uppercase tracking-[2.5px] text-[#D4AF37] font-semibold">
              BloomCraft Detail Inspector
            </p>
            <h2
              className="text-lg sm:text-xl font-bold text-white"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              Crop &amp; Inspect Product Detail
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close crop dialog"
            className="w-9 h-9 rounded-full border border-white/20 bg-white/5 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Crop Canvas Area */}
        <div className="relative h-[300px] sm:h-[400px] w-full bg-[#0b0b0b]">
          <Cropper
            image={originalImageSrc}
            crop={crop}
            zoom={zoom}
            aspect={activeAspect}
            minZoom={1}
            maxZoom={4}
            objectFit="contain"
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
            onMediaLoaded={handleMediaLoaded}
          />
        </div>

        {/* Controls Footer */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto bg-[#141414]">
          {/* Zoom Slider & Aspect Ratios */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-gray-300">
                <span className="uppercase tracking-[1.5px] text-gray-400">
                  Crop Zoom
                </span>
                <span className="text-[#D4AF37] font-semibold">
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={0.05}
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
                aria-label="Crop zoom level"
                className="w-full accent-[#D4AF37] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs uppercase tracking-[1.5px] text-gray-400">
                Aspect Ratio
              </span>
              <div className="flex flex-wrap gap-2">
                {ASPECT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAspectKey(option.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      aspectKey === option.id
                        ? "border-[#D4AF37] bg-[#D4AF37] text-black"
                        : "border-white/15 bg-white/5 text-gray-300 hover:border-[#D4AF37]/50"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Detail Label Selection */}
          <div className="space-y-2">
            <span className="block text-xs uppercase tracking-[1.5px] text-gray-400">
              Detail View Label
            </span>
            <div className="flex flex-wrap gap-2">
              {labelSuggestions.map((presetLabel) => (
                <button
                  key={presetLabel}
                  type="button"
                  onClick={() => setLabel(presetLabel)}
                  className={`px-3 py-1 rounded-full text-xs border transition cursor-pointer ${
                    label === presetLabel
                      ? "border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37] font-semibold"
                      : "border-white/15 text-gray-300 hover:border-[#D4AF37]/40"
                  }`}
                >
                  {presetLabel}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={label}
              maxLength={32}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Detail view name"
              className="w-full sm:max-w-xs px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleResetCrop}
              className="px-4 py-2.5 rounded-xl border border-white/20 text-xs sm:text-sm font-medium text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer"
            >
              Reset Selection
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-white/15 text-xs sm:text-sm text-gray-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveCrop}
                disabled={applying}
                className="px-6 py-2.5 rounded-xl bg-[#D4AF37] text-black font-bold text-xs sm:text-sm hover:bg-[#e5c158] transition cursor-pointer disabled:opacity-60"
              >
                {applying ? "Generating Preview..." : "Apply Crop Preview"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageCropModal;
