import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";

import Navbar from "../component/Navbar";
import Footer from "../component/Footer";
import ProductImageViewer from "../component/ProductImageViewer";
import { FiHeart, FiShoppingCart } from "../component/Icons";
import {
  getProductById,
  getProducts,
  resolveProductImageUrl,
} from "../services/productApi";
import { addToCart, getCart, updateCartItem } from "../services/cartApi";
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist,
} from "../services/wishlistApi";
import { setCart } from "../redux/cartSlice";
import { setWishlist } from "../redux/wishlistSlice";
import { useAuth } from "../contexts/AuthContext";
import { getApiErrorMessage } from "../utils/getApiErrorMessage";

const CATEGORY_LABELS = {
  realflower: "Real Flowers",
  crochet: "Crochet Collection",
  wedding: "Wedding Collection",
};

const getActiveVariants = (product) => {
  if (!Array.isArray(product?.variants)) return [];
  return product.variants.filter((v) => v && v.is_active !== false);
};

const pickDefaultVariantId = (variants) => {
  if (!variants.length) return null;
  const inStock = variants.find((v) => Number(v.stock) > 0);
  return (inStock || variants[0]).id;
};

const getAvailableColors = (product) => {
  if (!Array.isArray(product?.colors)) return [];
  return product.colors.filter(
    (c) => c && typeof c.name === "string" && c.name.trim() && c.hex
  );
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();

  const cart = useSelector((state) => state.cart.cart);
  const wishlist = useSelector((state) => state.wishlist.wishlist);

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [retryNonce, setRetryNonce] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [addingToCart, setAddingToCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [updatingWishlist, setUpdatingWishlist] = useState(false);

  const requestKey = `${id}:${retryNonce}`;
  const loading = loadedRequestKey !== requestKey;

  useEffect(() => {
    let isCancelled = false;

    getProductById(id)
      .then((data) => {
        if (isCancelled) return;
        const activeVars = getActiveVariants(data);
        const colors = getAvailableColors(data);

        setProduct(data);
        setSelectedVariantId(pickDefaultVariantId(activeVars));
        setSelectedColor(colors[0]?.name?.trim() || "");
        setQuantity(1);
        setNotFound(false);
        setFetchError("");
        setLoadedRequestKey(requestKey);

        getProducts(data?.category)
          .then((list) => {
            if (isCancelled) return;
            const filtered = (Array.isArray(list) ? list : [])
              .filter((item) => Number(item.id) !== Number(data.id))
              .slice(0, 4);
            setRelatedProducts(filtered);
          })
          .catch(() => {
            if (!isCancelled) setRelatedProducts([]);
          });
      })
      .catch((error) => {
        if (isCancelled) return;
        setProduct(null);
        setRelatedProducts([]);
        setSelectedVariantId(null);
        setSelectedColor("");
        if (error?.response?.status === 404) {
          setNotFound(true);
          setFetchError("");
        } else {
          setNotFound(false);
          setFetchError(
            getApiErrorMessage(error, "Unable to load product details.")
          );
        }
        setLoadedRequestKey(requestKey);
      });

    return () => {
      isCancelled = true;
    };
  }, [id, requestKey]);

  const handleRetry = useCallback(() => {
    setNotFound(false);
    setFetchError("");
    setRetryNonce((prev) => prev + 1);
  }, []);

  const activeVariants = useMemo(
    () => (product ? getActiveVariants(product) : []),
    [product]
  );

  const hasVariants = activeVariants.length > 0;

  const selectedVariant = useMemo(() => {
    if (!hasVariants) return null;
    return (
      activeVariants.find((v) => Number(v.id) === Number(selectedVariantId)) ||
      activeVariants[0]
    );
  }, [activeVariants, hasVariants, selectedVariantId]);

  const availableColors = useMemo(
    () => getAvailableColors(product),
    [product]
  );

  const activeColor = useMemo(() => {
    if (!availableColors.length) return "";
    const matched = availableColors.find(
      (c) => c.name.trim() === selectedColor.trim()
    );
    return (matched || availableColors[0]).name.trim();
  }, [availableColors, selectedColor]);

  const displayedPrice = selectedVariant
    ? selectedVariant.price
    : product?.price;

  const rawStock = selectedVariant
    ? Number(selectedVariant.stock)
    : product?.stock;

  const hasFiniteStock =
    typeof rawStock === "number" && !Number.isNaN(rawStock);
  const isVariantInactive = Boolean(
    selectedVariant && selectedVariant.is_active === false
  );
  const isOutOfStock =
    isVariantInactive || (hasFiniteStock && rawStock <= 0);
  const maxStock = hasFiniteStock ? rawStock : null;
  const activeQuantity =
    hasFiniteStock && maxStock > 0 ? Math.min(quantity, maxStock) : quantity;

  const existingCartItem = useMemo(() => {
    if (!product) return null;
    const targetVariantId =
      selectedVariant?.id !== undefined && selectedVariant?.id !== null
        ? Number(selectedVariant.id)
        : null;
    const targetColor = (activeColor || "").trim().toLowerCase();

    return (
      cart.find((item) => {
        const itemVariantId =
          item.variant?.id !== undefined && item.variant?.id !== null
            ? Number(item.variant.id)
            : null;
        const itemColor = (item.selected_color || "").trim().toLowerCase();

        return (
          Number(item.product?.id) === Number(product.id) &&
          itemVariantId === targetVariantId &&
          itemColor === targetColor
        );
      }) || null
    );
  }, [cart, product, selectedVariant, activeColor]);

  const existingWishlistItem = useMemo(
    () =>
      wishlist.find(
        (item) => Number(item.product?.id) === Number(product?.id)
      ) || null,
    [wishlist, product?.id]
  );

  const isWishlisted = Boolean(existingWishlistItem);
  const categoryLabel =
    CATEGORY_LABELS[product?.category] || product?.category || "Collection";
  const categoryPath = product?.category ? `/${product.category}` : "/explore";

  const selectedFlowerCount = selectedVariant?.flower_count
    ? Number(selectedVariant.flower_count)
    : null;

  const handleSelectVariant = (variant) => {
    if (Number(variant.stock) <= 0 || variant.is_active === false) return;
    setSelectedVariantId(variant.id);
    setQuantity(1);
  };

  const handleDecreaseQty = () => {
    setQuantity((prev) => Math.max(1, Math.min(prev, maxStock ?? prev) - 1));
  };

  const handleIncreaseQty = () => {
    setQuantity((prev) => {
      const current =
        hasFiniteStock && maxStock > 0 ? Math.min(prev, maxStock) : prev;
      if (hasFiniteStock) {
        return Math.min(maxStock, current + 1);
      }
      return current + 1;
    });
  };

  const handleAddToCart = async () => {
    if (addingToCart) return;

    if (!user) {
      navigate("/login", { state: { from: `/products/${id}` } });
      return;
    }

    if (!product || isOutOfStock) {
      toast.error("This product option is currently out of stock");
      return;
    }

    if (hasVariants && !selectedVariant) {
      toast.error("Please select an available size");
      return;
    }

    setAddingToCart(true);

    try {
      if (existingCartItem) {
        if (hasFiniteStock && existingCartItem.quantity >= maxStock) {
          toast.error(
            `Maximum available stock (${maxStock}) is already in your cart`
          );
          return;
        }

        const desiredQuantity = existingCartItem.quantity + activeQuantity;
        if (hasFiniteStock && desiredQuantity > maxStock) {
          const remaining = Math.max(0, maxStock - existingCartItem.quantity);
          toast.error(
            `Only ${remaining} more can be added (available stock: ${maxStock})`
          );
          return;
        }

        await updateCartItem(existingCartItem.id, desiredQuantity);
        const updatedCart = await getCart();
        dispatch(setCart(updatedCart));
        toast.success(`Cart quantity updated to ${desiredQuantity}`);
      } else {
        await addToCart(product.id, activeQuantity, {
          variantId: selectedVariant?.id ?? null,
          selectedColor: activeColor,
        });
        const updatedCart = await getCart();
        dispatch(setCart(updatedCart));
        toast.success("Added to cart successfully");
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to add product to cart"));
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!user) {
      navigate("/login", { state: { from: `/products/${id}` } });
      return;
    }

    if (!product || isOutOfStock) {
      toast.error("This product option is currently out of stock");
      return;
    }

    if (hasVariants && !selectedVariant) {
      toast.error("Please select an available size");
      return;
    }

    setBuyingNow(true);

    try {
      if (existingCartItem) {
        if (existingCartItem.quantity !== activeQuantity) {
          await updateCartItem(existingCartItem.id, activeQuantity);
        }
      } else {
        await addToCart(product.id, activeQuantity, {
          variantId: selectedVariant?.id ?? null,
          selectedColor: activeColor,
        });
      }

      const updatedCart = await getCart();
      dispatch(setCart(updatedCart));
      navigate("/checkout");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to proceed to checkout"));
    } finally {
      setBuyingNow(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      navigate("/login", { state: { from: `/products/${id}` } });
      return;
    }

    if (!product || updatingWishlist) return;

    setUpdatingWishlist(true);

    try {
      if (isWishlisted && existingWishlistItem) {
        await removeFromWishlist(existingWishlistItem.id);
        const updatedWishlist = await getWishlist();
        dispatch(setWishlist(updatedWishlist));
        toast.success("Removed from wishlist");
      } else {
        const response = await addToWishlist(product.id);
        const updatedWishlist = await getWishlist();
        dispatch(setWishlist(updatedWishlist));

        if (response?.message === "Already in wishlist") {
          toast("Product is already in your wishlist");
        } else {
          toast.success("Added to wishlist");
        }
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to update wishlist"));
    } finally {
      setUpdatingWishlist(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080C15] text-white flex flex-col">
      <Navbar />

      {/* BREADCRUMB */}
      <div className="w-full py-3.5 border-b border-white/5 bg-[#080C15]">
        <div className="w-full px-4 sm:px-6 lg:px-8 lg:max-w-7xl lg:mx-auto flex items-center justify-between gap-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[10px] font-medium text-neutral-500 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <Link
              to="/"
              className="hover:text-[#D4AF37] transition-colors shrink-0 flex items-center gap-1"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"
                  clipRule="evenodd"
                />
              </svg>
              Home
            </Link>
            <span className="opacity-20 shrink-0">/</span>
            <Link
              to="/explore"
              className="hover:text-[#D4AF37] transition-colors shrink-0 uppercase tracking-widest text-[9px] font-black"
            >
              Explore
            </Link>
            {product?.category && (
              <>
                <span className="opacity-20 shrink-0">/</span>
                <Link
                  to={categoryPath}
                  className="hover:text-[#D4AF37] transition-colors shrink-0 uppercase tracking-widest text-[9px] font-black"
                >
                  {categoryLabel}
                </Link>
              </>
            )}
            {product?.title && (
              <>
                <span className="opacity-20 shrink-0">/</span>
                <span className="text-[#F5E6B8] truncate min-w-0 uppercase tracking-widest text-[9px] font-black max-w-[180px] sm:max-w-xs">
                  {product.title}
                </span>
              </>
            )}
          </nav>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#D4AF37]/30 bg-white/[0.02] text-[10px] font-bold uppercase tracking-wider text-neutral-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer"
          >
            <span aria-hidden="true">←</span>
            Back
          </button>
        </div>
      </div>

      <main className="flex-1">
        {/* LOADING STATE */}
        {loading && (
          <section className="w-full bg-[#080C15] py-8 lg:py-10">
            <div className="w-full lg:max-w-7xl lg:mx-auto px-4 sm:px-6 lg:px-8">
              <div className="lg:grid lg:grid-cols-[88px_1fr_440px] xl:grid-cols-[100px_1fr_480px] lg:gap-6 xl:gap-10 animate-pulse">
                <div className="hidden lg:flex flex-col gap-2.5">
                  <div className="w-full aspect-[3/4] rounded-2xl bg-white/5" />
                  <div className="w-full aspect-[3/4] rounded-2xl bg-white/5" />
                </div>
                <div className="w-full aspect-[3/4] rounded-[2rem] lg:rounded-[2.5rem] bg-[#060A12] border border-white/5" />
                <div className="mt-6 lg:mt-0 space-y-5">
                  <div className="h-6 w-28 rounded-lg bg-[#D4AF37]/15" />
                  <div className="h-10 w-3/4 rounded-xl bg-white/10" />
                  <div className="h-28 w-full rounded-3xl bg-white/5" />
                  <div className="h-14 w-full rounded-2xl bg-white/5" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-14 rounded-xl bg-white/10" />
                    <div className="h-14 rounded-xl bg-[#D4AF37]/20" />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* NOT FOUND STATE */}
        {!loading && notFound && (
          <section className="w-full bg-[#080C15] py-16 px-4">
            <div className="bg-[#060A12] border border-[#D4AF37]/25 rounded-3xl p-8 sm:p-14 text-center max-w-2xl mx-auto shadow-2xl">
              <p className="text-[10px] font-black uppercase tracking-[3px] text-[#D4AF37] mb-3">
                BloomCraft Boutique
              </p>
              <h1
                className="text-3xl sm:text-4xl font-bold text-white mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Product Not Found
              </h1>
              <p className="text-neutral-400 text-sm sm:text-base mb-8 leading-relaxed">
                This floral arrangement may no longer be available or the
                product link is invalid.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to="/explore"
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#D4AF37] text-[#080C15] font-bold text-sm hover:bg-[#e5c158] transition"
                >
                  Explore Collection
                </Link>
                <Link
                  to="/"
                  className="w-full sm:w-auto px-8 py-3 rounded-xl border border-[#D4AF37]/40 text-[#F5E6B8] hover:border-[#D4AF37] hover:text-[#D4AF37] text-sm transition"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* ERROR STATE */}
        {!loading && !notFound && fetchError && (
          <section className="w-full bg-[#080C15] py-16 px-4">
            <div className="bg-[#060A12] border border-red-500/30 rounded-3xl p-8 sm:p-14 text-center max-w-2xl mx-auto shadow-2xl">
              <h1
                className="text-2xl sm:text-3xl font-bold text-white mb-3"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Unable to Load Product
              </h1>
              <p className="text-neutral-400 text-sm sm:text-base mb-7">
                {fetchError}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#D4AF37] text-[#080C15] font-bold text-sm hover:bg-[#e5c158] transition cursor-pointer"
                >
                  Try Again
                </button>
                <Link
                  to="/explore"
                  className="w-full sm:w-auto px-8 py-3 rounded-xl border border-[#D4AF37]/40 text-[#F5E6B8] hover:border-[#D4AF37] hover:text-[#D4AF37] text-sm transition"
                >
                  Browse Products
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* PRODUCT DETAILS */}
        {!loading && !notFound && !fetchError && product && (
          <>
            {/* MAIN PRODUCT SECTION */}
            <section className="w-full bg-[#080C15] pb-14 sm:pb-12">
              <div className="w-full lg:max-w-7xl lg:mx-auto lg:px-8 lg:py-10">
                <div className="lg:grid lg:grid-cols-[88px_1fr_440px] xl:grid-cols-[100px_1fr_480px] lg:gap-6 xl:gap-10 lg:items-start">
                  {/* 1 & 2: DESKTOP THUMBNAILS + RESPONSIVE GALLERY / ZOOM */}
                  <ProductImageViewer
                    key={product.id}
                    product={product}
                    rawStock={rawStock}
                    hasFiniteStock={hasFiniteStock}
                    isOutOfStock={isOutOfStock}
                    flowerCount={selectedFlowerCount}
                  />

                  {/* 3. PRODUCT INFO */}
                  <div className="flex flex-col w-full px-4 sm:px-6 lg:px-0 pt-5 lg:pt-0">
                    {/* Category Tag + Mobile Wishlist */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Link
                          to={categoryPath}
                          className="text-[10px] font-black tracking-[0.22em] uppercase text-[#D4AF37] bg-[#D4AF37]/10 border border-[#D4AF37]/25 px-3 py-1.5 rounded-lg hover:bg-[#D4AF37]/20 transition"
                        >
                          {categoryLabel}
                        </Link>
                        {isOutOfStock ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg bg-red-500/15 text-red-400 border border-red-500/30">
                            Out of Stock
                          </span>
                        ) : hasFiniteStock ? (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg border ${
                              rawStock <= 5
                                ? "bg-[#D4AF37]/20 text-[#F5E6B8] border-[#D4AF37]/50"
                                : "bg-[#D4AF37]/10 text-[#F5E6B8] border-[#D4AF37]/25"
                            }`}
                          >
                            {rawStock <= 5
                              ? `Only ${rawStock} left`
                              : `${rawStock} in stock`}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg bg-[#D4AF37]/10 text-[#F5E6B8] border border-[#D4AF37]/25">
                            In Stock
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleWishlist}
                        disabled={updatingWishlist}
                        aria-label={
                          isWishlisted
                            ? "Remove from wishlist"
                            : "Add to wishlist"
                        }
                        className={`lg:hidden w-11 h-11 flex items-center justify-center rounded-2xl border transition-all active:scale-90 shadow-xl cursor-pointer disabled:opacity-60 ${
                          isWishlisted
                            ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37]"
                            : "border-white/10 bg-white/5 text-neutral-300 hover:text-[#D4AF37] hover:border-[#D4AF37]/30"
                        }`}
                      >
                        <FiHeart
                          size={20}
                          className={
                            isWishlisted ? "text-[#D4AF37] fill-[#D4AF37]" : ""
                          }
                        />
                      </button>
                    </div>

                    {/* Product Name */}
                    <h1
                      className="text-[1.85rem] sm:text-4xl lg:text-[2.5rem] font-bold text-white leading-[1.12] mb-5 tracking-tight"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      {product.title}
                    </h1>

                    {/* Price Value Card */}
                    <div className="bg-white/[0.03] border border-[#D4AF37]/20 backdrop-blur-md rounded-3xl p-6 mb-6 flex items-center justify-between gap-4 shadow-2xl">
                      <div>
                        <span className="text-[10px] text-[#F5E6B8]/70 font-black uppercase tracking-[0.2em] block mb-2">
                          Current Value
                        </span>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                            ₹{displayedPrice}
                          </span>
                          {selectedFlowerCount && (
                            <span className="text-[10px] font-black text-[#D4AF37] bg-[#D4AF37]/10 border border-[#D4AF37]/30 px-3 py-1 rounded-lg uppercase tracking-widest">
                              {selectedFlowerCount}{" "}
                              {selectedFlowerCount === 1 ? "Flower" : "Flowers"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 text-[#D4AF37] text-[10px] font-black uppercase tracking-widest">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="w-4 h-4"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3 13.5V6a2 2 0 012-2h9v9.5M14 9h4.586a1 1 0 01.707.293l1.414 1.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-5-1H8m0 0a2 2 0 11-4 0m4 0a2 2 0 10-4 0m13 0a2 2 0 11-4 0m4 0a2 2 0 10-4 0"
                            />
                          </svg>
                          Free
                        </div>
                        <div className="flex items-center gap-1.5 text-[#F5E6B8] text-[10px] font-black uppercase tracking-widest">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-4 h-4 text-[#D4AF37]"
                            aria-hidden="true"
                          >
                            <path
                              fillRule="evenodd"
                              d="M12.516 2.17a.75.75 0 00-1.032 0 11.209 11.209 0 01-7.877 3.08.75.75 0 00-.722.515A12.74 12.74 0 002.25 9.75c0 5.942 4.064 10.933 9.563 12.348a.749.749 0 00.374 0c5.499-1.415 9.563-6.406 9.563-12.348 0-1.39-.223-2.73-.635-3.985a.75.75 0 00-.722-.516l-.143.001c-2.996 0-5.717-1.17-7.734-3.08zm3.094 8.016a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
                              clipRule="evenodd"
                            />
                          </svg>
                          Authentic
                        </div>
                      </div>
                    </div>

                    {/* PRODUCT ACTIONS */}
                    <div className="flex flex-col gap-4 mb-8">
                      {existingCartItem && (
                        <div className="flex items-center justify-between text-xs bg-[#D4AF37]/10 border border-[#D4AF37]/25 rounded-xl px-4 py-2.5">
                          <span className="text-[#F5E6B8]">
                            In cart:{" "}
                            <strong className="text-white">
                              {existingCartItem.quantity}
                            </strong>
                          </span>
                          <Link
                            to="/cart"
                            className="font-bold text-[#D4AF37] hover:underline"
                          >
                            View Cart →
                          </Link>
                        </div>
                      )}

                      {/* Quantity + Desktop Wishlist Row */}
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="flex items-center h-14 bg-white/5 border border-white/10 rounded-2xl overflow-hidden shrink-0 px-2">
                          <button
                            type="button"
                            onClick={handleDecreaseQty}
                            disabled={isOutOfStock || activeQuantity <= 1}
                            aria-label="Decrease quantity"
                            className="w-11 sm:w-12 h-full text-neutral-400 hover:text-[#D4AF37] font-black text-xl transition-colors active:scale-90 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            −
                          </button>
                          <div
                            aria-live="polite"
                            className="w-10 sm:w-12 text-center font-black text-white text-base select-none"
                          >
                            {isOutOfStock ? 0 : activeQuantity}
                          </div>
                          <button
                            type="button"
                            onClick={handleIncreaseQty}
                            disabled={
                              isOutOfStock ||
                              (hasFiniteStock && activeQuantity >= maxStock)
                            }
                            aria-label="Increase quantity"
                            className="w-11 sm:w-12 h-full text-neutral-400 hover:text-[#D4AF37] font-black text-xl transition-colors active:scale-90 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleWishlist}
                          disabled={updatingWishlist}
                          className={`hidden lg:flex flex-1 h-14 items-center justify-center rounded-2xl border-2 font-black text-[11px] uppercase tracking-[0.2em] transition-all group active:scale-95 cursor-pointer disabled:opacity-60 ${
                            isWishlisted
                              ? "text-[#D4AF37] border-[#D4AF37]/40 bg-[#D4AF37]/10 shadow-[0_0_24px_rgba(212,175,55,0.16)]"
                              : "text-neutral-400 border-white/10 hover:bg-white/5 hover:text-[#D4AF37] hover:border-[#D4AF37]/30"
                          }`}
                        >
                          <FiHeart
                            size={18}
                            className={`mr-2 transition-transform group-hover:scale-115 ${
                              isWishlisted ? "text-[#D4AF37] fill-[#D4AF37]" : ""
                            }`}
                          />
                          {updatingWishlist
                            ? "Updating..."
                            : isWishlisted
                            ? "In Wishlist"
                            : "Add Wishlist"}
                        </button>
                      </div>

                      {/* Primary Action Buttons */}
                      {!isOutOfStock ? (
                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={addingToCart || buyingNow}
                            className="w-full py-3.5 sm:py-4 h-14 bg-white text-[#080C15] rounded-xl font-bold text-sm tracking-wide hover:bg-[#F5E6B8] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
                          >
                            <FiShoppingCart size={18} />
                            {addingToCart
                              ? "Adding..."
                              : existingCartItem
                              ? "Update Cart"
                              : "Add to Cart"}
                          </button>

                          <button
                            type="button"
                            onClick={handleBuyNow}
                            disabled={buyingNow || addingToCart}
                            className="w-full py-3.5 sm:py-4 h-14 bg-[#D4AF37] text-[#080C15] rounded-xl font-bold text-sm tracking-wide hover:bg-[#e5c158] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(212,175,55,0.28)] cursor-pointer disabled:opacity-60"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              className="w-4 h-4"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.75a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 01.913-.143z"
                                clipRule="evenodd"
                              />
                            </svg>
                            {buyingNow ? "Preparing Checkout..." : "Buy Now"}
                          </button>
                        </div>
                      ) : (
                        <div className="w-full h-14 bg-[#060A12] border border-[#D4AF37]/20 text-neutral-400 rounded-xl font-semibold flex items-center justify-center gap-2 cursor-not-allowed">
                          Out of Stock
                        </div>
                      )}
                    </div>

                    {/* DYNAMIC VARIANT SELECTION */}
                    {hasVariants && (
                      <div className="mb-6">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-black uppercase tracking-wider text-neutral-300">
                            Size &amp; Flower Count
                          </span>
                          {selectedVariant && (
                            <span className="text-[11px] font-bold text-[#D4AF37]">
                              {selectedVariant.size}
                              {selectedFlowerCount
                                ? ` · ${selectedFlowerCount} ${
                                    selectedFlowerCount === 1
                                      ? "Flower"
                                      : "Flowers"
                                  }`
                                : ""}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {activeVariants.map((variant) => {
                            const isSelected =
                              Number(variant.id) ===
                              Number(selectedVariant?.id);
                            const variantOutOfStock =
                              Number(variant.stock) <= 0 ||
                              variant.is_active === false;
                            const count = variant.flower_count
                              ? Number(variant.flower_count)
                              : null;

                            return (
                              <button
                                key={variant.id}
                                type="button"
                                disabled={variantOutOfStock}
                                onClick={() => handleSelectVariant(variant)}
                                aria-pressed={isSelected}
                                className={`relative overflow-hidden rounded-2xl p-3 text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/50 ${
                                  isSelected && !variantOutOfStock
                                    ? "bg-[#D4AF37]/15 text-[#F5E6B8] border-2 border-[#D4AF37] shadow-[0_10px_28px_rgba(212,175,55,0.22)] scale-[1.02] z-10 cursor-pointer"
                                    : variantOutOfStock
                                    ? "opacity-35 border border-white/10 bg-white/[0.02] text-neutral-500 cursor-not-allowed"
                                    : "bg-white/5 text-neutral-200 border border-white/10 hover:border-[#D4AF37]/60 hover:text-white active:scale-95 cursor-pointer"
                                }`}
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <span
                                    className={`text-[13px] font-black ${
                                      isSelected && !variantOutOfStock
                                        ? "text-[#D4AF37]"
                                        : "text-white"
                                    }`}
                                  >
                                    {variant.size}
                                  </span>
                                  <span
                                    className={`text-xs font-bold ${
                                      isSelected && !variantOutOfStock
                                        ? "text-[#F5E6B8]"
                                        : "text-[#D4AF37]"
                                    }`}
                                  >
                                    ₹{variant.price}
                                  </span>
                                </div>
                                <div
                                  className={`text-[10px] mt-1 font-medium ${
                                    isSelected && !variantOutOfStock
                                      ? "text-[#F5E6B8]/85"
                                      : "text-neutral-400"
                                  }`}
                                >
                                  {variantOutOfStock ? (
                                    <span className="text-red-400 font-semibold">
                                      Out of stock
                                    </span>
                                  ) : count ? (
                                    `${count} ${
                                      count === 1 ? "Flower" : "Flowers"
                                    } · ${variant.stock} left`
                                  ) : (
                                    `${variant.stock} available`
                                  )}
                                </div>
                                {variantOutOfStock && (
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                                  >
                                    <div className="w-[140%] h-px bg-neutral-500/40 rotate-12" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* ADMIN-CONFIGURED COLOR SELECTION */}
                    {availableColors.length > 0 && (
                      <div className="mb-6">
                        <span className="text-xs font-black uppercase tracking-wider text-neutral-300 block mb-3">
                          Colour —{" "}
                          <span className="text-[#F5E6B8] font-bold normal-case tracking-normal">
                            {activeColor}
                          </span>
                        </span>
                        <div className="flex flex-wrap gap-3">
                          {availableColors.map((color) => {
                            const colorName = color.name.trim();
                            const isSelected = colorName === activeColor;
                            return (
                              <button
                                key={`${colorName}-${color.hex}`}
                                type="button"
                                onClick={() => setSelectedColor(colorName)}
                                aria-label={`Select color ${colorName}`}
                                aria-pressed={isSelected}
                                title={colorName}
                                className="relative cursor-pointer focus:outline-none"
                              >
                                <div
                                  className={`relative w-11 h-11 rounded-full border-2 transition-all duration-200 p-1 ${
                                    isSelected
                                      ? "border-[#D4AF37] scale-110 shadow-lg shadow-[#D4AF37]/25"
                                      : "border-white/15 hover:border-[#D4AF37]/50 hover:scale-105"
                                  }`}
                                >
                                  <div
                                    className="w-full h-full rounded-full border border-black/30 shadow-inner"
                                    style={{ backgroundColor: color.hex }}
                                  />
                                  {isSelected && (
                                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#D4AF37] rounded-full border-2 border-[#080C15] flex items-center justify-center">
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 12 12"
                                        fill="none"
                                        className="w-2.5 h-2.5"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M2 6l2.5 2.5L10 3.5"
                                          stroke="#080C15"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* TRUST BADGES */}
                    <div className="grid grid-cols-3 gap-2.5 mb-4">
                      <div className="flex flex-col items-center text-center gap-1.5 bg-white/[0.03] border border-[#D4AF37]/15 rounded-xl p-3">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="w-5 h-5 text-[#D4AF37]"
                          aria-hidden="true"
                        >
                          <path
                            fillRule="evenodd"
                            d="M12.516 2.17a.75.75 0 00-1.032 0 11.209 11.209 0 01-7.877 3.08.75.75 0 00-.722.515A12.74 12.74 0 002.25 9.75c0 5.942 4.064 10.933 9.563 12.348a.749.749 0 00.374 0c5.499-1.415 9.563-6.406 9.563-12.348 0-1.39-.223-2.73-.635-3.985a.75.75 0 00-.722-.516l-.143.001c-2.996 0-5.717-1.17-7.734-3.08zm3.094 8.016a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
                            clipRule="evenodd"
                          />
                        </svg>
                        <span className="text-[10px] font-bold text-neutral-400 leading-tight">
                          100%
                          <br />
                          Authentic
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center gap-1.5 bg-white/[0.03] border border-[#D4AF37]/15 rounded-xl p-3">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          className="w-5 h-5 text-[#F5E6B8]"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 13.5V6a2 2 0 012-2h9v9.5M14 9h4.586a1 1 0 01.707.293l1.414 1.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-5-1H8m0 0a2 2 0 11-4 0m4 0a2 2 0 10-4 0m13 0a2 2 0 11-4 0m4 0a2 2 0 10-4 0"
                          />
                        </svg>
                        <span className="text-[10px] font-bold text-neutral-400 leading-tight">
                          Free
                          <br />
                          Express
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center gap-1.5 bg-white/[0.03] border border-[#D4AF37]/15 rounded-xl p-3">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          className="w-5 h-5 text-[#D4AF37]"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3"
                          />
                        </svg>
                        <span className="text-[10px] font-bold text-neutral-400 leading-tight">
                          Freshness
                          <br />
                          Assured
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ACCORDION SECTIONS */}
            <section className="w-full bg-[#060A12] border-t border-white/5">
              <div className="w-full lg:max-w-7xl lg:mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-6">
                <div className="divide-y divide-white/5">
                  <details className="group py-5 cursor-pointer" open>
                    <summary className="flex justify-between items-center list-none [&::-webkit-details-marker]:hidden min-h-[44px] select-none">
                      <span className="font-black text-[11px] tracking-[0.2em] uppercase text-[#F5E6B8]">
                        Description &amp; Craftsmanship
                      </span>
                      <span className="text-[#D4AF37] group-open:rotate-45 transition-transform duration-300 text-2xl font-light leading-none flex-shrink-0 ml-4">
                        +
                      </span>
                    </summary>
                    <div className="pt-4 pb-2">
                      <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line break-words">
                        {product.description}
                      </p>
                    </div>
                  </details>

                  <details className="group py-5 cursor-pointer">
                    <summary className="flex justify-between items-center list-none [&::-webkit-details-marker]:hidden min-h-[44px] select-none">
                      <span className="font-black text-[11px] tracking-[0.2em] uppercase text-[#F5E6B8]">
                        Product Specifications
                      </span>
                      <span className="text-[#D4AF37] group-open:rotate-45 transition-transform duration-300 text-2xl font-light leading-none flex-shrink-0 ml-4">
                        +
                      </span>
                    </summary>
                    <div className="pt-4 pb-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                        <div className="flex justify-between py-3 border-b border-white/5">
                          <span className="text-xs text-neutral-500">
                            Collection
                          </span>
                          <span className="text-xs text-white font-bold">
                            {categoryLabel}
                          </span>
                        </div>

                        {selectedVariant && (
                          <div className="flex justify-between py-3 border-b border-white/5">
                            <span className="text-xs text-neutral-500">
                              Selected Size
                            </span>
                            <span className="text-xs text-white font-bold">
                              {selectedVariant.size}
                            </span>
                          </div>
                        )}

                        {selectedFlowerCount && (
                          <div className="flex justify-between py-3 border-b border-white/5">
                            <span className="text-xs text-neutral-500">
                              Flower Count
                            </span>
                            <span className="text-xs text-[#D4AF37] font-bold">
                              {selectedFlowerCount}{" "}
                              {selectedFlowerCount === 1
                                ? "Flower"
                                : "Flowers"}
                            </span>
                          </div>
                        )}

                        {activeColor && (
                          <div className="flex justify-between py-3 border-b border-white/5">
                            <span className="text-xs text-neutral-500">
                              Colorway
                            </span>
                            <span className="text-xs text-white font-bold">
                              {activeColor}
                            </span>
                          </div>
                        )}

                        <div className="flex justify-between py-3 border-b border-white/5">
                          <span className="text-xs text-neutral-500">
                            Availability
                          </span>
                          <span className="text-xs text-white font-bold">
                            {isOutOfStock
                              ? "Out of Stock"
                              : hasFiniteStock
                              ? `${rawStock} available`
                              : "In Stock"}
                          </span>
                        </div>

                        <div className="flex justify-between py-3 border-b border-white/5">
                          <span className="text-xs text-neutral-500">
                            Origin
                          </span>
                          <span className="text-xs text-white font-bold">
                            Handcrafted in India
                          </span>
                        </div>
                      </div>
                    </div>
                  </details>

                  <details className="group py-5 cursor-pointer">
                    <summary className="flex justify-between items-center list-none [&::-webkit-details-marker]:hidden min-h-[44px] select-none">
                      <span className="font-black text-[11px] tracking-[0.2em] uppercase text-[#F5E6B8]">
                        Delivery, Payment &amp; Returns
                      </span>
                      <span className="text-[#D4AF37] group-open:rotate-45 transition-transform duration-300 text-2xl font-light leading-none flex-shrink-0 ml-4">
                        +
                      </span>
                    </summary>
                    <div className="pt-4 pb-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-4">
                        <span className="w-2 h-2 rounded-full bg-[#D4AF37] mt-1.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-white mb-1">
                            Free Express Delivery
                          </div>
                          <div className="text-[11px] text-neutral-400 leading-relaxed">
                            Complimentary careful packaging and express shipping
                            on all orders.
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-4">
                        <span className="w-2 h-2 rounded-full bg-[#F5E6B8] mt-1.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-white mb-1">
                            Quality &amp; Care Support
                          </div>
                          <div className="text-[11px] text-neutral-400 leading-relaxed">
                            Every arrangement is inspected before dispatch for
                            premium finish and presentation.
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-4">
                        <span className="w-2 h-2 rounded-full bg-[#D4AF37] mt-1.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-white mb-1">
                            Secure Payments
                          </div>
                          <div className="text-[11px] text-neutral-400 leading-relaxed">
                            Pay securely via Razorpay (UPI, Cards, Net Banking,
                            Wallets) or Cash on Delivery.
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-4">
                        <span className="w-2 h-2 rounded-full bg-[#F5E6B8] mt-1.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-white mb-1">
                            100% Authentic Craft
                          </div>
                          <div className="text-[11px] text-neutral-400 leading-relaxed">
                            Handcrafted directly by BloomCraft&apos;s boutique
                            florists and artisans.
                          </div>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            </section>

            {/* RELATED PRODUCTS ("COMPLETE YOUR COLLECTION") */}
            {relatedProducts.length > 0 && (
              <section className="w-full bg-[#060A12] border-t border-white/5">
                <div className="w-full lg:max-w-7xl lg:mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
                  <div className="flex items-center justify-between mb-6 sm:mb-8">
                    <div>
                      <p className="text-[9px] font-black tracking-[0.3em] uppercase text-[#D4AF37] mb-1">
                        The Collection
                      </p>
                      <h2
                        className="text-xl sm:text-2xl font-bold text-white"
                        style={{ fontFamily: "Playfair Display, serif" }}
                      >
                        Complete Your Collection
                      </h2>
                    </div>

                    <Link
                      to={categoryPath}
                      className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 hover:text-[#D4AF37] transition-colors flex-shrink-0 ml-4"
                    >
                      View All →
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                    {relatedProducts.map((rp) => {
                      const rpImage = resolveProductImageUrl(rp.img);
                      const rpVariants = getActiveVariants(rp);
                      const rpPrice =
                        rpVariants.length > 0 ? rpVariants[0].price : rp.price;

                      return (
                        <Link
                          key={rp.id}
                          to={`/products/${rp.id}`}
                          className="group block"
                        >
                          <div
                            className="relative overflow-hidden bg-[#080C15] rounded-2xl border border-[#D4AF37]/15 group-hover:border-[#D4AF37]/45 transition-colors mb-3"
                            style={{ aspectRatio: "3 / 4" }}
                          >
                            {rpImage && (
                              <img
                                src={rpImage}
                                alt={rp.title}
                                loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <div className="space-y-1 px-0.5">
                            <div className="text-[9px] text-[#D4AF37] uppercase tracking-widest font-bold">
                              {CATEGORY_LABELS[rp.category] || rp.category}
                            </div>
                            <h3 className="text-xs sm:text-sm font-bold text-neutral-200 group-hover:text-white transition-colors line-clamp-2 leading-snug">
                              {rp.title}
                            </h3>
                            <span className="text-sm font-black text-[#F5E6B8]">
                              ₹{rpPrice}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ProductDetails;
