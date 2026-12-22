
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import Navbar from "../component/Navbar";
import { useAuth } from "../contexts/AuthContext";

import {
  getWishlist,
  removeFromWishlist,
} from "../services/wishlistApi";

import {
  addToCart,
  getCart,
} from "../services/cartApi";

import { setWishlist } from "../redux/wishlistSlice";
import { setCart } from "../redux/cartSlice";

import toast from "react-hot-toast";

const Wishlist = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);
  const [addingProductId, setAddingProductId] = useState(null);

  const cart = useSelector((state) => state.cart.cart);
  const wishlist = useSelector(
    (state) => state.wishlist.wishlist
  );

  // Load wishlist from Django backend
  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let isMounted = true;

    const loadWishlist = async () => {
      try {
        setLoading(true);

        const data = await getWishlist();

        if (isMounted) {
          dispatch(setWishlist(data));
        }
      } catch (error) {
        console.error("Wishlist loading error:", error);
        toast.error("Unable to load wishlist");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadWishlist();

    return () => {
      isMounted = false;
    };
  }, [user, navigate, dispatch]);

  // Add product to cart
  const handleAddToCart = async (product) => {
    if (!user) {
      navigate("/login");
      return;
    }

    const hasSelectableVariants =
      Array.isArray(product?.variants) &&
      product.variants.some((v) => v && v.is_active !== false);

    if (hasSelectableVariants) {
      toast("Please select a size on the product page");
      navigate(`/products/${product.id}`);
      return;
    }

    const alreadyInCart = cart.some(
      (item) => Number(item.product?.id) === Number(product.id)
    );

    if (alreadyInCart) {
      toast.error("Product is already in cart");
      navigate("/cart");
      return;
    }

    try {
      setAddingProductId(product.id);

      await addToCart(product.id, 1);

      const updatedCart = await getCart();

      dispatch(setCart(updatedCart));

      toast.success("Added to cart successfully");
    } catch (error) {
      console.error("Add to cart error:", error);

      const message = error.response?.data?.product ||
        error.response?.data?.quantity ||
        error.response?.data?.detail;

      toast.error(
        Array.isArray(message) ? message[0] :
        typeof message === "string" ? message :
        "Unable to add product to cart"
      );
    } finally {
      setAddingProductId(null);
    }
  };

  // Remove product from wishlist
  const handleRemove = async (id) => {
    try {
      setRemovingId(id);

      await removeFromWishlist(id);

      const updatedWishlist = await getWishlist();

      dispatch(setWishlist(updatedWishlist));

      toast.success("Removed from wishlist");
    } catch (error) {
      console.error("Wishlist remove error:", error);
      toast.error("Unable to remove from wishlist");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      <Navbar />

      <div className="min-h-screen bg-[#131313] p-10">
        <h1
          className="text-4xl text-white text-center mb-12"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          My Wishlist ❤️
        </h1>

        {loading ? (
          <p className="text-gray-400 text-center text-xl">
            Loading wishlist...
          </p>
        ) : wishlist.length === 0 ? (
          <h2 className="text-gray-400 text-center text-2xl">
            No products in wishlist
          </h2>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wishlist.map((item) => {
              const product = item.product;

              if (!product) return null;

              return (
                <div
                  key={item.id}
                  className="bg-black/40 p-3 rounded-xl border border-[#d4af37]/20"
                >
                  <img
                    src={product.img}
                    alt={product.title}
                    onClick={() => navigate(`/products/${product.id}`)}
                    className="w-full h-[280px] object-cover rounded-lg cursor-pointer"
                    loading="lazy"
                  />

                  <div className="flex justify-between items-start gap-3 mt-4">
                    <h3
                      onClick={() => navigate(`/products/${product.id}`)}
                      className="text-white cursor-pointer hover:text-[#d4af37] transition"
                    >
                      {product.title}
                    </h3>

                    <span className="text-[#d4af37] whitespace-nowrap">
                      ₹{product.price}
                    </span>
                  </div>



                  {product.description && (
  <p className="text-gray-400 text-sm mt-2 line-clamp-3">
    {product.description}
  </p>
)}

                  <button
                    onClick={() => handleRemove(item.id)}
                    disabled={removingId === item.id}
                    className="text-red-400 mt-3 disabled:opacity-50"
                  >
                    {removingId === item.id
                      ? "Removing..."
                      : "Remove ❌"}
                  </button>

                  <button
                    onClick={() => handleAddToCart(product)}
                    disabled={addingProductId === product.id}
                    className="w-full mt-4 min-h-[44px] py-3 bg-[#d4af37] text-black rounded-lg font-semibold transition-all duration-300 ease-out touch-manipulation select-none [@media(hover:hover)]:hover:bg-[#e5c158] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_8px_22px_rgba(212,175,55,0.35)] active:scale-95 active:bg-[#b89424] active:shadow-inner disabled:opacity-50 disabled:active:scale-100"
                  >
                    {addingProductId === product.id
                      ? "Adding..."
                      : "ADD TO CART"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};

export default Wishlist;
