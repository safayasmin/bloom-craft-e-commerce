import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";

import Navbar from "../component/Navbar";
import Footer from "../component/Footer";
import { FiHeart, FiShoppingCart } from "../component/Icons";
import { getProductById } from "../services/productApi";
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

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();

  const cart = useSelector((state) => state.cart.cart);
  const wishlist = useSelector((state) => state.wishlist.wishlist);

  const [product, setProduct] = useState(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [retryNonce, setRetryNonce] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const [selectedImage, setSelectedImage] = useState("");
  const [imageError, setImageError] = useState(false);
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
        setProduct(data);
        setSelectedImage(data?.img || "");
        setImageError(false);
        setQuantity(1);
        setNotFound(false);
        setFetchError("");
        setLoadedRequestKey(requestKey);
      })
      .catch((error) => {
        if (isCancelled) return;
        setProduct(null);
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

  const galleryImages = useMemo(() => {
    if (!product) return [];

    const candidates = [
      product.img,
      ...(Array.isArray(product.images) ? product.images : []),
      ...(Array.isArray(product.additional_images)
        ? product.additional_images
        : []),
    ].filter((src) => typeof src === "string" && src.trim().length > 0);

    return [...new Set(candidates)];
  }, [product]);

  const hasFiniteStock =
    typeof product?.stock === "number" && !Number.isNaN(product.stock);
  const isOutOfStock = hasFiniteStock && product.stock <= 0;
  const maxStock = hasFiniteStock ? product.stock : null;
  const activeQuantity =
    hasFiniteStock && maxStock > 0 ? Math.min(quantity, maxStock) : quantity;

  const existingCartItem = useMemo(
    () =>
      cart.find(
        (item) => Number(item.product?.id) === Number(product?.id)
      ) || null,
    [cart, product?.id]
  );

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

  const handleDecreaseQty = () => {
    setQuantity((prev) => Math.max(1, Math.min(prev, maxStock ?? prev) - 1));
  };

  const handleIncreaseQty = () => {
    setQuantity((prev) => {
      const current = hasFiniteStock && maxStock > 0 ? Math.min(prev, maxStock) : prev;
      if (hasFiniteStock) {
        return Math.min(maxStock, current + 1);
      }
      return current + 1;
    });
  };

  const handleAddToCart = async () => {
    if (!user) {
      navigate("/login", { state: { from: `/products/${id}` } });
      return;
    }

    if (!product || isOutOfStock) {
      toast.error("This product is currently out of stock");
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
        const targetQuantity = hasFiniteStock
          ? Math.min(maxStock, desiredQuantity)
          : desiredQuantity;

        await updateCartItem(existingCartItem.id, targetQuantity);
        const updatedCart = await getCart();
        dispatch(setCart(updatedCart));

        if (hasFiniteStock && desiredQuantity > maxStock) {
          toast.success(`Cart updated to maximum available stock (${maxStock})`);
        } else {
          toast.success("Cart quantity updated");
        }
      } else {
        await addToCart(product.id, activeQuantity);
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
      toast.error("This product is currently out of stock");
      return;
    }

    setBuyingNow(true);

    try {
      if (existingCartItem) {
        if (existingCartItem.quantity !== activeQuantity) {
          await updateCartItem(existingCartItem.id, activeQuantity);
        }
      } else {
        await addToCart(product.id, activeQuantity);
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
    <div className="min-h-screen bg-[#131313] text-white flex flex-col">
      <Navbar />

      <main className="relative flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[360px] rounded-full bg-[#D4AF37]/10 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Breadcrumb / Back Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-400"
            >
              <Link to="/" className="hover:text-[#D4AF37] transition">
                Home
              </Link>
              <span>/</span>
              <Link to="/explore" className="hover:text-[#D4AF37] transition">
                Explore
              </Link>
              {product?.category && (
                <>
                  <span>/</span>
                  <Link
                    to={categoryPath}
                    className="hover:text-[#D4AF37] transition"
                  >
                    {categoryLabel}
                  </Link>
                </>
              )}
              {product?.title && (
                <>
                  <span>/</span>
                  <span className="text-[#D4AF37] line-clamp-1 max-w-[220px] sm:max-w-xs">
                    {product.title}
                  </span>
                </>
              )}
            </nav>

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#D4AF37]/30 bg-black/40 text-xs sm:text-sm text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition cursor-pointer"
            >
              <span aria-hidden="true">←</span>
              Back
            </button>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="bg-black/45 backdrop-blur-xl border border-[#D4AF37]/20 rounded-3xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 animate-pulse">
              <div className="lg:col-span-6 aspect-square rounded-2xl bg-white/5" />
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <div className="h-6 w-32 rounded-full bg-white/10" />
                <div className="h-10 w-3/4 rounded-xl bg-white/10" />
                <div className="h-8 w-36 rounded-xl bg-[#D4AF37]/20" />
                <div className="h-24 w-full rounded-xl bg-white/5" />
                <div className="h-12 w-40 rounded-xl bg-white/10" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="h-12 rounded-xl bg-[#D4AF37]/20" />
                  <div className="h-12 rounded-xl bg-white/10" />
                </div>
              </div>
            </div>
          )}

          {/* Not Found / Invalid ID State */}
          {!loading && notFound && (
            <div className="bg-black/45 backdrop-blur-xl border border-[#D4AF37]/25 rounded-3xl p-8 sm:p-14 text-center max-w-2xl mx-auto shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
              <p className="text-xs uppercase tracking-[3px] text-[#D4AF37] mb-3">
                BloomCraft Boutique
              </p>
              <h1
                className="text-3xl sm:text-4xl font-bold text-white mb-4"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Product Not Found
              </h1>
              <p className="text-gray-400 text-sm sm:text-base mb-8 leading-relaxed">
                This floral arrangement may no longer be available or the
                product link is invalid.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to="/explore"
                  className="w-full sm:w-auto px-8 py-3 rounded-full bg-[#D4AF37] text-black font-semibold text-sm hover:bg-[#e5c158] transition"
                >
                  Explore Collection
                </Link>
                <Link
                  to="/"
                  className="w-full sm:w-auto px-8 py-3 rounded-full border border-[#D4AF37]/40 text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] text-sm transition"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          )}

          {/* API Error State */}
          {!loading && !notFound && fetchError && (
            <div className="bg-black/45 backdrop-blur-xl border border-red-500/30 rounded-3xl p-8 sm:p-14 text-center max-w-2xl mx-auto">
              <h1
                className="text-2xl sm:text-3xl font-bold text-white mb-3"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Unable to Load Product
              </h1>
              <p className="text-gray-400 text-sm sm:text-base mb-7">
                {fetchError}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="w-full sm:w-auto px-8 py-3 rounded-full bg-[#D4AF37] text-black font-semibold text-sm hover:bg-[#e5c158] transition cursor-pointer"
                >
                  Try Again
                </button>
                <Link
                  to="/explore"
                  className="w-full sm:w-auto px-8 py-3 rounded-full border border-[#D4AF37]/40 text-gray-200 hover:border-[#D4AF37] hover:text-[#D4AF37] text-sm transition"
                >
                  Browse Products
                </Link>
              </div>
            </div>
          )}

          {/* Product Details Showcase */}
          {!loading && !notFound && !fetchError && product && (
            <div className="bg-black/45 backdrop-blur-xl border border-[#D4AF37]/25 rounded-3xl p-5 sm:p-8 lg:p-10 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                {/* Product Media */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-[#181818] aspect-square">
                    {selectedImage && !imageError ? (
                      <img
                        src={selectedImage}
                        alt={product.title || "BloomCraft floral arrangement"}
                        onError={() => setImageError(true)}
                        className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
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

                    <Link
                      to={categoryPath}
                      className="absolute top-4 left-4 bg-[#D4AF37] text-black px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg hover:bg-[#e5c158] transition"
                    >
                      {categoryLabel}
                    </Link>

                    <button
                      type="button"
                      onClick={handleWishlist}
                      disabled={updatingWishlist}
                      aria-label={
                        isWishlisted
                          ? "Remove from wishlist"
                          : "Add to wishlist"
                      }
                      className="absolute top-4 right-4 w-11 h-11 rounded-full bg-black/75 backdrop-blur-md border border-[#D4AF37]/30 flex items-center justify-center hover:border-[#D4AF37] hover:scale-105 transition cursor-pointer disabled:opacity-60"
                    >
                      <FiHeart
                        size={20}
                        className={
                          isWishlisted
                            ? "text-[#D4AF37] fill-[#D4AF37]"
                            : "text-white"
                        }
                      />
                    </button>
                  </div>

                  {/* Additional Images (only shown if multiple images exist) */}
                  {galleryImages.length > 1 && (
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                      {galleryImages.map((imgUrl, idx) => {
                        const isActive = selectedImage === imgUrl;
                        return (
                          <button
                            key={`${imgUrl}-${idx}`}
                            type="button"
                            onClick={() => {
                              setSelectedImage(imgUrl);
                              setImageError(false);
                            }}
                            aria-label={`View image ${idx + 1}`}
                            className={`aspect-square rounded-xl overflow-hidden border transition cursor-pointer ${
                              isActive
                                ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/40"
                                : "border-white/15 opacity-75 hover:opacity-100 hover:border-[#D4AF37]/50"
                            }`}
                          >
                            <img
                              src={imgUrl}
                              alt={`${product.title} view ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Product Information */}
                <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs uppercase tracking-[2.5px] text-[#D4AF37] font-semibold">
                        {categoryLabel}
                      </span>

                      {isOutOfStock ? (
                        <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/35">
                          Out of Stock
                        </span>
                      ) : hasFiniteStock ? (
                        <span
                          className={`px-3.5 py-1 rounded-full text-xs font-semibold border ${
                            product.stock <= 5
                              ? "bg-amber-500/15 text-amber-300 border-amber-400/35"
                              : "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
                          }`}
                        >
                          {product.stock <= 5
                            ? `Only ${product.stock} left in stock`
                            : `In Stock (${product.stock} available)`}
                        </span>
                      ) : (
                        <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                          In Stock
                        </span>
                      )}
                    </div>

                    <h1
                      className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-tight"
                      style={{ fontFamily: "Playfair Display, serif" }}
                    >
                      {product.title}
                    </h1>

                    <p className="text-2xl sm:text-3xl font-bold text-[#D4AF37]">
                      ₹{product.price}
                    </p>
                  </div>

                  {/* Description */}
                  <div className="border-y border-white/10 py-5">
                    <h2 className="text-xs uppercase tracking-[2px] text-gray-400 mb-2.5">
                      Description
                    </h2>
                    <p className="text-gray-300 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      {product.description}
                    </p>
                  </div>

                  {/* Quantity Selector */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <span className="text-xs uppercase tracking-[2px] text-gray-400">
                        Quantity
                      </span>

                      {existingCartItem && (
                        <Link
                          to="/cart"
                          className="text-xs text-[#D4AF37] hover:underline"
                        >
                          In cart: {existingCartItem.quantity} — View Cart →
                        </Link>
                      )}
                    </div>

                    <div className="inline-flex items-center rounded-xl border border-[#D4AF37]/30 bg-[#181818] overflow-hidden">
                      <button
                        type="button"
                        onClick={handleDecreaseQty}
                        disabled={isOutOfStock || activeQuantity <= 1}
                        aria-label="Decrease quantity"
                        className="w-12 h-11 flex items-center justify-center text-lg font-semibold text-white hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        −
                      </button>

                      <span
                        aria-live="polite"
                        className="w-14 text-center text-base font-semibold text-white select-none"
                      >
                        {isOutOfStock ? 0 : activeQuantity}
                      </span>

                      <button
                        type="button"
                        onClick={handleIncreaseQty}
                        disabled={
                          isOutOfStock ||
                          (hasFiniteStock && activeQuantity >= maxStock)
                        }
                        aria-label="Increase quantity"
                        className="w-12 h-11 flex items-center justify-center text-lg font-semibold text-white hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Primary Action Buttons */}
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        disabled={isOutOfStock || addingToCart || buyingNow}
                        className="min-h-[48px] px-6 py-3 rounded-xl bg-[#D4AF37] text-black font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 transition-all duration-300 hover:bg-[#e5c158] hover:shadow-[0_10px_28px_rgba(212,175,55,0.35)] active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
                      >
                        <FiShoppingCart size={18} />
                        {isOutOfStock
                          ? "Out of Stock"
                          : addingToCart
                          ? "Adding..."
                          : existingCartItem
                          ? "Update Cart"
                          : "Add to Cart"}
                      </button>

                      <button
                        type="button"
                        onClick={handleBuyNow}
                        disabled={isOutOfStock || buyingNow || addingToCart}
                        className="min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37] bg-black/50 text-[#D4AF37] font-bold text-sm sm:text-base inline-flex items-center justify-center transition-all duration-300 hover:bg-[#D4AF37] hover:text-black active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {buyingNow ? "Preparing Checkout..." : "Buy Now"}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleWishlist}
                      disabled={updatingWishlist}
                      className="w-full min-h-[46px] px-6 py-2.5 rounded-xl border border-white/15 bg-white/[0.03] text-gray-200 font-medium text-sm inline-flex items-center justify-center gap-2.5 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition cursor-pointer disabled:opacity-60"
                    >
                      <FiHeart
                        size={17}
                        className={
                          isWishlisted
                            ? "text-[#D4AF37] fill-[#D4AF37]"
                            : "text-current"
                        }
                      />
                      {updatingWishlist
                        ? "Updating Wishlist..."
                        : isWishlisted
                        ? "Saved in Wishlist"
                        : "Add to Wishlist"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ProductDetails;
