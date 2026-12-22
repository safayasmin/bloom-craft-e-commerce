import { useEffect, useState } from "react";
import api from "../../services/authApi";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { updateProduct } from "../../redux/productSlice";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";
import { resolveProductImageUrl } from "../../services/productApi";
import AdminImageSlot from "../components/AdminImageSlot";

const PRODUCT_CATEGORIES = [
  { value: "realflower", label: "Real Flower" },
  { value: "crochet", label: "Crochet" },
  { value: "wedding", label: "Wedding" },
];

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];

const EditProduct = () => {
  const { id } = useParams();

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    price: "",
    stock: "",
    img: "",
    is_active: true,
  });

  const [frontFile, setFrontFile] = useState(null);
  const [frontPreview, setFrontPreview] = useState("");

  const [existingSideUrl, setExistingSideUrl] = useState("");
  const [sideFile, setSideFile] = useState(null);
  const [sidePreview, setSidePreview] = useState("");
  const [removeSideImage, setRemoveSideImage] = useState(false);

  const [existingBackUrl, setExistingBackUrl] = useState("");
  const [backFile, setBackFile] = useState(null);
  const [backPreview, setBackPreview] = useState("");
  const [removeBackImage, setRemoveBackImage] = useState(false);

  const [colors, setColors] = useState([]);
  const [colorName, setColorName] = useState("");
  const [colorHex, setColorHex] = useState("#D4AF37");

  const [variants, setVariants] = useState([]);

  useEffect(() => {
    return () => {
      if (frontPreview.startsWith("blob:")) URL.revokeObjectURL(frontPreview);
    };
  }, [frontPreview]);

  useEffect(() => {
    return () => {
      if (sidePreview.startsWith("blob:")) URL.revokeObjectURL(sidePreview);
    };
  }, [sidePreview]);

  useEffect(() => {
    return () => {
      if (backPreview.startsWith("blob:")) URL.revokeObjectURL(backPreview);
    };
  }, [backPreview]);

  useEffect(() => {
    let isMounted = true;
    const getProduct = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/products/admin/${id}/`);
        if (isMounted && res.data) {
          setForm({
            title: res.data.title ?? "",
            description: res.data.description ?? "",
            category: res.data.category ?? "",
            price: res.data.price ?? "",
            stock: res.data.stock ?? "",
            img: res.data.img ?? "",
            is_active: res.data.is_active ?? true,
          });
          setExistingSideUrl(res.data.side_image ?? "");
          setExistingBackUrl(res.data.back_image ?? "");
          setRemoveSideImage(false);
          setRemoveBackImage(false);
          setColors(Array.isArray(res.data.colors) ? res.data.colors : []);
          setVariants(
            Array.isArray(res.data.variants)
              ? res.data.variants.map((v) => ({
                  id: v.id,
                  size: v.size ?? "",
                  flower_count:
                    v.flower_count !== null && v.flower_count !== undefined
                      ? String(v.flower_count)
                      : "",
                  price: v.price ?? "",
                  stock: v.stock ?? 0,
                  is_active: v.is_active ?? true,
                }))
              : []
          );
        }
      } catch (error) {
        console.error("Error fetching product:", error);
        if (isMounted) {
          toast.error(getApiErrorMessage(error, "Failed to load product."));
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    getProduct();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const hasVariantsSection = true;

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSelectSlotFile = (angle, file) => {
    const previewUrl = URL.createObjectURL(file);
    if (angle === "front") {
      setFrontFile(file);
      setFrontPreview(previewUrl);
    } else if (angle === "side") {
      setSideFile(file);
      setSidePreview(previewUrl);
      setRemoveSideImage(false);
    } else if (angle === "back") {
      setBackFile(file);
      setBackPreview(previewUrl);
      setRemoveBackImage(false);
    }
  };

  const handleAddColor = () => {
    const trimmedName = colorName.trim();
    if (!trimmedName) {
      toast.error("Please enter a color name");
      return;
    }

    if (
      colors.some((c) => c.name.toLowerCase() === trimmedName.toLowerCase())
    ) {
      toast.error("This color is already added");
      return;
    }

    setColors((prev) => [
      ...prev,
      { name: trimmedName, hex: colorHex.toUpperCase() },
    ]);
    setColorName("");
  };

  const handleRemoveColor = (nameToRemove) => {
    setColors((prev) => prev.filter((c) => c.name !== nameToRemove));
  };

  const handleToggleSize = (sizeLabel) => {
    const exists = variants.some(
      (v) => v.size.trim().toLowerCase() === sizeLabel.toLowerCase()
    );

    if (exists) {
      setVariants((prev) =>
        prev.filter(
          (v) => v.size.trim().toLowerCase() !== sizeLabel.toLowerCase()
        )
      );
      return;
    }

    setVariants((prev) => [
      ...prev,
      {
        size: sizeLabel,
        flower_count: "",
        price: "",
        stock: "",
        is_active: true,
      },
    ]);
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        size: "",
        flower_count: "",
        price: "",
        stock: "",
        is_active: true,
      },
    ]);
  };

  const handleVariantChange = (index, field, value) => {
    setVariants((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleRemoveVariant = (index) => {
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const title = form.title.trim();
    const category = form.category.trim();
    const description = form.description.trim();
    const imgUrl = form.img.trim();

    if (!title || !category || (!frontFile && !imgUrl)) {
      toast.error(
        "Please fill Product Name, Category, and Cover Image"
      );
      return;
    }

    if (!PRODUCT_CATEGORIES.some((c) => c.value === category)) {
      toast.error("Category must be Real Flower, Crochet, or Wedding");
      return;
    }

    const stock =
      form.stock === "" || form.stock === null || form.stock === undefined
        ? null
        : Number(form.stock);

    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      toast.error("Stock must be a whole number of 0 or more");
      return;
    }

    const preparedVariants = [];
    const seenSizes = new Set();
    for (const variant of variants) {
      const vSize = variant.size.trim();
      if (!vSize) {
        toast.error("Each variant must have a size name");
        return;
      }
      if (seenSizes.has(vSize.toLowerCase())) {
        toast.error(`Duplicate variant size: ${vSize}`);
        return;
      }
      seenSizes.add(vSize.toLowerCase());

      const rawCount = String(variant.flower_count ?? "").trim();
      const parsedFlowers = Number(rawCount);
      if (
        !rawCount ||
        !Number.isInteger(parsedFlowers) ||
        parsedFlowers < 1
      ) {
        toast.error(
          `Flower Count for ${vSize} must be a positive whole number`
        );
        return;
      }

      if (!variant.price || Number(variant.price) <= 0) {
        toast.error(`Price for ${vSize} must be greater than zero`);
        return;
      }

      if (variant.stock === "" || variant.stock === null) {
        toast.error(`Please enter stock for ${vSize}`);
        return;
      }

      const parsedStock = Number(variant.stock);
      if (!Number.isInteger(parsedStock) || parsedStock < 0) {
        toast.error(`Stock for ${vSize} must be a whole number of 0 or more`);
        return;
      }

      preparedVariants.push({
        id: variant.id || null,
        size: vSize,
        flower_count: parsedFlowers,
        price: variant.price,
        stock: parsedStock,
        is_active: variant.is_active ?? true,
      });
    }

    const effectivePrice =
      form.price ||
      (preparedVariants.length > 0
        ? String(Math.min(...preparedVariants.map((v) => Number(v.price))))
        : "");

    if (!effectivePrice || Number(effectivePrice) <= 0) {
      toast.error("Price must be greater than zero");
      return;
    }

    const finalColors = [...colors];
    const pendingColor = colorName.trim();
    if (
      pendingColor &&
      !finalColors.some(
        (c) => c.name.toLowerCase() === pendingColor.toLowerCase()
      )
    ) {
      finalColors.push({ name: pendingColor, hex: colorHex.toUpperCase() });
    }

    try {
      setSaving(true);

      const formData = new FormData();
      formData.append("title", title);
      formData.append("category", category);
      formData.append("price", effectivePrice);
      formData.append("description", description);
      formData.append("is_active", form.is_active ? "true" : "false");
      formData.append("stock", stock !== null ? String(stock) : "");
      formData.append("colors", JSON.stringify(finalColors));
      formData.append("variants", JSON.stringify(preparedVariants));

      if (frontFile) {
        formData.append("img", frontFile);
      } else {
        formData.append("img", imgUrl);
      }

      if (sideFile) {
        formData.append("side_image", sideFile);
      } else if (removeSideImage) {
        formData.append("remove_side_image", "true");
      }

      if (backFile) {
        formData.append("back_image", backFile);
      } else if (removeBackImage) {
        formData.append("remove_back_image", "true");
      }

      const res = await api.patch(`/products/admin/${id}/`, formData);

      dispatch(updateProduct(res.data));

      toast.success("Product Updated");

      navigate("/admin/products");
    } catch (error) {
      console.error("Error updating product:", error);
      toast.error(getApiErrorMessage(error, "Failed to update product."));
    } finally {
      setSaving(false);
    }
  };

  const displayFrontPreview = frontPreview || resolveProductImageUrl(form.img);
  const displaySidePreview = removeSideImage
    ? ""
    : sidePreview || resolveProductImageUrl(existingSideUrl);
  const displayBackPreview = removeBackImage
    ? ""
    : backPreview || resolveProductImageUrl(existingBackUrl);

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto bg-[#111] border border-[#D4AF37]/25 rounded-2xl shadow-2xl p-6 sm:p-8">
        <h1 className="text-4xl font-bold text-[#D4AF37] mb-8">
          Edit Product
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-semibold text-[#D4AF37] text-sm">
                    Product Name <span className="text-red-400">*</span>
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.title.length} / 200
                  </span>
                </div>
                <input
                  type="text"
                  name="title"
                  maxLength={200}
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Product Name"
                  className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-semibold text-[#D4AF37] text-sm">
                    Product Description
                  </label>
                  <span className="text-xs text-gray-500">
                    {form.description.length} / 2000
                  </span>
                </div>
                <textarea
                  name="description"
                  rows={4}
                  maxLength={2000}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Product Description"
                  className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition resize-y"
                />
              </div>

              <div className="space-y-3">
                <h2 className="font-semibold text-[#D4AF37] text-sm">
                  Product Images
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <AdminImageSlot
                    label="Cover Image"
                    shortTitle="Cover Image"
                    required
                    previewUrl={displayFrontPreview}
                    onSelectFile={(file) => handleSelectSlotFile("front", file)}
                    canRemove={Boolean(frontFile)}
                    removeLabel="Revert"
                    onRemove={() => {
                      setFrontFile(null);
                      setFrontPreview("");
                    }}
                  />

                  <AdminImageSlot
                    label="Side Image"
                    shortTitle="Side Image"
                    previewUrl={displaySidePreview}
                    onSelectFile={(file) => handleSelectSlotFile("side", file)}
                    canRemove={Boolean(
                      sideFile || (existingSideUrl && !removeSideImage)
                    )}
                    onRemove={() => {
                      setSideFile(null);
                      setSidePreview("");
                      setRemoveSideImage(Boolean(existingSideUrl));
                    }}
                  />

                  <AdminImageSlot
                    label="Back Image"
                    shortTitle="Back Image"
                    previewUrl={displayBackPreview}
                    onSelectFile={(file) => handleSelectSlotFile("back", file)}
                    canRemove={Boolean(
                      backFile || (existingBackUrl && !removeBackImage)
                    )}
                    onRemove={() => {
                      setBackFile(null);
                      setBackPreview("");
                      setRemoveBackImage(Boolean(existingBackUrl));
                    }}
                  />
                </div>

                <input
                  type="text"
                  name="img"
                  value={form.img}
                  onChange={handleChange}
                  disabled={Boolean(frontFile)}
                  placeholder="Image URL"
                  className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 text-sm focus:outline-none focus:border-[#D4AF37] transition disabled:opacity-50"
                />
              </div>

              <div className="space-y-3">
                <label className="block font-semibold text-[#D4AF37] text-sm">
                  Colors
                </label>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <div className="flex items-center gap-3 bg-[#1b1611] border border-[#D4AF37]/30 rounded-xl px-3 py-2">
                    <input
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      aria-label="Pick color"
                      className="w-9 h-9 rounded-full border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-xs font-mono text-gray-300 uppercase">
                      {colorHex}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={colorName}
                    onChange={(e) => setColorName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddColor();
                      }
                    }}
                    placeholder="Color name (e.g. Crimson Red, Ivory)"
                    className="flex-1 bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition"
                  />

                  <button
                    type="button"
                    onClick={handleAddColor}
                    className="bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black font-semibold px-5 py-3 rounded-xl transition cursor-pointer"
                  >
                    Add Color
                  </button>
                </div>

                {colors.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {colors.map((color) => (
                      <div
                        key={color.name}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1b1611] border border-[#D4AF37]/35 text-xs text-white"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="font-medium">{color.name}</span>
                        <span className="text-gray-400 font-mono">
                          {color.hex}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveColor(color.name)}
                          aria-label={`Remove ${color.name}`}
                          className="ml-1 text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="p-5 rounded-2xl bg-[#16120e] border border-[#D4AF37]/20 space-y-4 shadow-lg">
                <div>
                  <label className="block mb-2 font-semibold text-[#D4AF37] text-sm">
                    Category <span className="text-red-400">*</span>
                  </label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition"
                  >
                    <option value="">Select Category</option>
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1.5 font-semibold text-[#D4AF37] text-sm">
                      Price (₹) <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="number"
                      name="price"
                      min="1"
                      value={form.price}
                      onChange={handleChange}
                      placeholder="Price"
                      className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition"
                    />
                  </div>

                  <div>
                    <label className="block mb-1.5 font-semibold text-[#D4AF37] text-sm">
                      Stock
                    </label>
                    <input
                      type="number"
                      name="stock"
                      min="0"
                      value={form.stock}
                      onChange={handleChange}
                      placeholder="Stock"
                      className="w-full bg-[#1b1611] border border-[#D4AF37]/30 text-white placeholder-gray-500 rounded-xl p-3 focus:outline-none focus:border-[#D4AF37] transition"
                    />
                  </div>
                </div>
              </div>

              {hasVariantsSection && (
                <div className="p-5 rounded-2xl bg-[#080C15] border border-[#D4AF37]/25 space-y-4 shadow-lg">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs uppercase tracking-[2px] text-[#D4AF37] font-semibold">
                      Available Sizes
                    </span>
                    <button
                      type="button"
                      onClick={handleAddVariant}
                      className="px-3 py-1 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[11px] font-semibold text-[#F5E6B8] hover:bg-[#D4AF37] hover:text-[#080C15] transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50"
                    >
                      + Custom Size
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {SIZE_OPTIONS.map((sizeOption) => {
                      const isSelected = variants.some(
                        (v) =>
                          v.size.trim().toLowerCase() ===
                          sizeOption.toLowerCase()
                      );
                      return (
                        <button
                          key={sizeOption}
                          type="button"
                          onClick={() => handleToggleSize(sizeOption)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50 ${
                            isSelected
                              ? "border-[#D4AF37] bg-[#D4AF37] text-[#080C15] shadow-[0_0_16px_rgba(212,175,55,0.2)]"
                              : "border-[#D4AF37]/25 bg-[#060A12] text-neutral-200 hover:border-[#D4AF37] hover:text-[#F5E6B8]"
                          }`}
                        >
                          {sizeOption}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    Click sizes to add or remove variants with independent flower counts, prices, and stock.
                  </p>

                  {variants.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      <p className="text-xs font-semibold text-[#F5E6B8]">
                        Variant Details (Size, Flower Count, Price &amp; Stock)
                      </p>

                      {variants.map((variant, index) => (
                        <div
                          key={variant.id || index}
                          className="grid grid-cols-1 sm:grid-cols-[minmax(68px,0.85fr)_1fr_1fr_0.9fr_auto] gap-2 items-end p-3 rounded-xl bg-[#060A12] border border-[#D4AF37]/20"
                        >
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1">
                              Size
                            </span>
                            <input
                              type="text"
                              value={variant.size}
                              onChange={(e) =>
                                handleVariantChange(index, "size", e.target.value)
                              }
                              aria-label="Variant size"
                              placeholder="Size"
                              className="w-full bg-[#080C15] border border-[#D4AF37]/30 text-white placeholder-neutral-500 rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition"
                            />
                          </div>

                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1">
                              Flower Count
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={variant.flower_count}
                              onChange={(e) =>
                                handleVariantChange(
                                  index,
                                  "flower_count",
                                  e.target.value
                                )
                              }
                              aria-label={`Flower count for ${variant.size || "variant"}`}
                              placeholder="Flowers"
                              style={{ colorScheme: "dark" }}
                              className="w-full bg-[#080C15] border border-[#D4AF37]/30 text-white placeholder-neutral-500 rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition"
                            />
                          </div>

                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1">
                              Price (₹)
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={variant.price}
                              onChange={(e) =>
                                handleVariantChange(index, "price", e.target.value)
                              }
                              aria-label={`Price for ${variant.size || "variant"}`}
                              placeholder="Price ₹"
                              style={{ colorScheme: "dark" }}
                              className="w-full bg-[#080C15] border border-[#D4AF37]/30 text-white placeholder-neutral-500 rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition"
                            />
                          </div>

                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1">
                              Stock
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={variant.stock}
                              onChange={(e) =>
                                handleVariantChange(index, "stock", e.target.value)
                              }
                              aria-label={`Stock for ${variant.size || "variant"}`}
                              placeholder="Stock"
                              style={{ colorScheme: "dark" }}
                              className="w-full bg-[#080C15] border border-[#D4AF37]/30 text-white placeholder-neutral-500 rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveVariant(index)}
                            aria-label={`Delete ${variant.size || "variant"}`}
                            className="justify-self-end sm:justify-self-center text-red-400 hover:text-red-300 text-sm px-2.5 py-2 rounded-lg hover:bg-red-500/10 transition cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="p-5 rounded-2xl bg-[#16120e] border border-[#D4AF37]/20 flex items-center justify-between shadow-lg">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        form.is_active ? "bg-[#D4AF37]" : "bg-gray-500"
                      }`}
                    />
                    <span className="text-sm font-semibold text-white">
                      {form.is_active ? "Active / Listed" : "Inactive / Hidden"}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Controls whether this product appears in the store
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={form.is_active}
                  aria-label="Toggle product active status"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      is_active: !prev.is_active,
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
                    form.is_active ? "bg-[#D4AF37]" : "bg-gray-700"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-black transition ${
                      form.is_active ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-4 pt-4 border-t border-[#D4AF37]/15">
            <button
              type="button"
              onClick={() => navigate("/admin/products")}
              className="bg-[#1b1611] border border-[#D4AF37]/30 text-[#D4AF37] px-6 py-3 rounded-xl hover:bg-[#2a2218] transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || saving}
              className={`bg-[#D4AF37] hover:bg-[#c19a2b] text-black font-semibold px-6 py-3 rounded-xl transition cursor-pointer ${
                loading || saving ? "opacity-60 cursor-not-allowed" : ""
              }`}
            >
              {saving ? "Updating..." : "Update Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProduct;
