import React, { memo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import { addToCart, getCart } from "../services/cartApi";
import { resolveProductImageUrl } from "../services/productApi";
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from "../services/wishlistApi";

import { setCart } from "../redux/cartSlice";
import { setWishlist } from "../redux/wishlistSlice";

import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

document

const ProductCard = ({ product, index = 0 }) => {
  const navigate = useNavigate();
  const { user } = useAuth();

const dispatch = useDispatch();

const wishlist = useSelector(
  (state) => state.wishlist.wishlist
);


const cart = useSelector(
  (state) => state.cart.cart
);

const hasSelectableVariants =
  Array.isArray(product?.variants) &&
  product.variants.some((v) => v && v.is_active !== false);

const isInCart = cart.some(
  (item) => item.product.id === product.id
);

//   some()
// JavaScript Array Method.
// Array-ൽ കുറഞ്ഞത് ഒരു item condition satisfy ചെയ്യുന്നുണ്ടോ
  
const isWishlisted = wishlist.some(
  (item) => Number(item.product?.id) === Number(product.id)
);


const handleCart = async (e) => {
  e.stopPropagation();
  if (!user) {
    navigate("/login");
    return;
  }

  if (hasSelectableVariants) {
    toast("Please select a size on the product page");
    navigate(`/products/${product.id}`);
    return;
  }

  if (isInCart) {
    toast.success("Item already in cart");
    return;
  }

  try {
    await addToCart(product.id, 1);

    const updatedCart = await getCart();

    dispatch(setCart(updatedCart));

    toast.success("Added to cart successfully");
  } catch (error) {
    console.error("Error adding to cart:", error);

    toast.error(
      error.response?.data?.quantity?.[0] ||
      error.response?.data?.detail ||
      "Unable to add product to cart"
    );
  }
};




const handleWishlist = async (e) => {
  e.stopPropagation();
  if (!user) {
    navigate("/login");
    return;
  }

  try {
    if (isWishlisted) {
      const existingItem = wishlist.find(
        (item) => Number(item.product?.id) === Number(product.id)
      );

      await removeFromWishlist(existingItem.id);

      const updatedWishlist = await getWishlist();
      dispatch(setWishlist(updatedWishlist));

      toast.success("Removed from wishlist");
    } else {
      const response = await addToWishlist(product.id);

      const updatedWishlist = await getWishlist();
      dispatch(setWishlist(updatedWishlist));

      if (response.message === "Already in wishlist") {
        toast("Product is already in your wishlist");
      } else {
        toast.success("Added to wishlist");
      }
    }
  } catch (error) {
    console.error("Wishlist error:", error);
    toast.error("Unable to update wishlist");
  }
};



  return (
    <motion.div
      initial={{ opacity: 0, y: 200 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{
        duration: 0.6,
        delay: index * 0.15,
      }}
      whileHover={{ y: -10 }}
      className="group"
    >
      <div
        onClick={() => navigate(`/products/${product.id}`)}
        className="
          cursor-pointer
          bg-[#181818]
          rounded-3xl
          overflow-hidden
          border
          border-[#d4af37]/20
          transition-all
          duration-500
          hover:border-[#d4af37]
          hover:shadow-[0_20px_60px_rgba(212,175,55,0.35)]
        "
      >
        {/* IMAGE */}
       <div className="relative overflow-hidden h-[260px] sm:h-[300px] md:h-[340px]">

          <img
            src={resolveProductImageUrl(product.img)}
            alt={product.title || "Handmade floral product"}
            loading="lazy"
            decoding="async"
            width="340"
            height="340"
            className="
              w-full
              h-full
              object-cover
              transition-all
              duration-700
              group-hover:scale-110
            "
          />

          {/* Overlay */}
          <div
            className="
              absolute inset-0
              bg-gradient-to-t
              from-black/70
              via-transparent
              to-transparent
              opacity-0
              group-hover:opacity-100
              transition
              duration-500
            "
          />

          {/* Wishlist */}
      
<button
  onClick={handleWishlist}
  className="
    absolute
    top-4
    right-4
    w-11
    h-11
    rounded-full
    bg-black/70
    backdrop-blur-md
    flex
    items-center
    justify-center
    text-xl
    transition
    duration-300
    hover:scale-125
    hover:rotate-12
  "
>
  {isWishlisted ? "❤️" : "🤍"}
</button>


          {/* Category */}
          <span
            className="
              absolute
              bottom-4
              left-4
              bg-[#d4af37]
              text-black
              px-4
              py-1
              rounded-full
              text-xs
              font-bold
              uppercase
            "
          >
            {product.category}
          </span>

          {/* Add To Cart */}
        <button
  onClick={handleCart}
  disabled={isInCart}
            className="
              absolute
              left-4
              right-4
              bottom-4
              translate-y-0
              [@media(hover:hover)]:translate-y-20
              [@media(hover:hover)]:group-hover:translate-y-0
              transition-all
              duration-300
              ease-out
              bg-[#d4af37]
              text-black
              min-h-[44px]
              py-3
              rounded-xl
              font-bold
              touch-manipulation
              select-none
              [@media(hover:hover)]:hover:bg-[#e5c158]
              [@media(hover:hover)]:hover:scale-[1.02]
              [@media(hover:hover)]:hover:-translate-y-0.5
              [@media(hover:hover)]:hover:shadow-[0_10px_24px_rgba(212,175,55,0.38)]
              active:scale-95
              active:bg-[#b89424]
              active:shadow-inner
              disabled:opacity-75
              disabled:cursor-default
              disabled:active:scale-100
              [@media(hover:hover)]:disabled:hover:scale-100
              [@media(hover:hover)]:disabled:hover:translate-y-0
              [@media(hover:hover)]:disabled:hover:bg-[#d4af37]
              [@media(hover:hover)]:disabled:hover:shadow-none
            "
          >
          {isInCart ? "Added To Cart" : "Add To Cart"}
          </button>
        </div>

        {/* CONTENT */}
        <div className="p-3">
       
       <div className="flex items-center justify-between mt-2">
  <h3 className="text-white text-lg font-semibold line-clamp-1">
    {product.title}
  </h3>

  <p className="text-xl font-bold text-[#d4af37]">
    ₹{product.price}
  </p>
</div>

          {product.description && (
            <p className="text-gray-400 text-xs mt-1.5 line-clamp-2">
              {product.description}
            </p>
          )}
      

        </div>
      </div>
    </motion.div>
  );
};

export default memo(ProductCard);