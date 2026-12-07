import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { FiEye, FiHeart, FiTrash2, FiX } from "../../component/Icons";

const WishlistSection = ({ wishlist, onRemoveWishlist }) => {
  const [selectedProduct, setSelectedProduct] = useState(null);

  const handleRemove = (item) => {
    // API-ready hook point: DELETE /api/wishlist/:id/
    onRemoveWishlist(item.id);
    if (selectedProduct?.id === item.id) {
      setSelectedProduct(null);
    }
    toast.success(`${item.title} removed from wishlist`);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-6 border-b border-[#e9c349]/15">
        <div>
          <p className="text-xs uppercase tracking-[3px] text-[#e9c349] mb-1">
            Curated Favorites
          </p>
          <h2
            className="text-2xl sm:text-3xl text-white font-semibold"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            My Wishlist
          </h2>
        </div>

        <span className="text-xs uppercase tracking-[2px] text-gray-400">
          {wishlist.length} {wishlist.length === 1 ? "Item" : "Items"} Saved
        </span>
      </div>

      {/* Empty State or Responsive Product Grid */}
      {wishlist.length === 0 ? (
        <div className="bg-[#181818]/70 border border-dashed border-[#e9c349]/30 rounded-2xl p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#e9c349]/10 border border-[#e9c349]/30 flex items-center justify-center text-[#e9c349]">
            <FiHeart size={26} />
          </div>
          <h3
            className="text-xl text-white mb-2"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Your Wishlist is Empty
          </h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto mb-6">
            Save your favorite fresh bouquets, forever crochet blooms, and
            bridal arrangements to revisit anytime.
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#e9c349] text-black text-xs uppercase tracking-[2px] font-bold hover:bg-[#f5d76e] transition"
          >
            Explore Bouquets
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {wishlist.map((product) => (
            <div
              key={product.id}
              className="group bg-[#181818] rounded-3xl overflow-hidden border border-[#d4af37]/20 transition-all duration-500 hover:border-[#d4af37] hover:shadow-[0_20px_50px_rgba(212,175,55,0.22)] flex flex-col justify-between"
            >
              <div>
                {/* Image Wrapper matching ProductCard */}
                <div className="relative overflow-hidden h-[240px]">
                  <img
                    src={product.img}
                    alt={product.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-60" />

                  {product.category && (
                    <span className="absolute bottom-3 left-3 bg-[#d4af37] text-black px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      {product.category}
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-white text-lg font-semibold line-clamp-1">
                      {product.title}
                    </h3>
                    <p className="text-lg font-bold text-[#d4af37] shrink-0">
                      ₹{product.price}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="px-4 pb-4 pt-1 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedProduct(product)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#d4af37] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#f5d76e] transition cursor-pointer"
                >
                  <FiEye size={14} />
                  View Product
                </button>

                <button
                  type="button"
                  aria-label={`Remove ${product.title} from wishlist`}
                  onClick={() => handleRemove(product)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-red-500/35 text-red-400 hover:bg-red-500/10 text-xs font-semibold transition cursor-pointer"
                >
                  <FiTrash2 size={14} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Quick View Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-[#181818] border border-[#d4af37]/40 rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-64 md:h-full bg-[#111]">
              <img
                src={selectedProduct.img}
                alt={selectedProduct.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-block bg-[#d4af37]/15 text-[#d4af37] border border-[#d4af37]/40 px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-semibold">
                    {selectedProduct.category || "BloomCraft"}
                  </span>
                  <button
                    type="button"
                    aria-label="Close product preview"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1.5 text-gray-400 hover:text-white transition cursor-pointer"
                  >
                    <FiX size={18} />
                  </button>
                </div>

                <h3
                  className="text-2xl text-white font-semibold mt-4"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  {selectedProduct.title}
                </h3>

                <p className="text-2xl font-bold text-[#d4af37] mt-2">
                  ₹{selectedProduct.price}
                </p>

                <p className="text-sm text-gray-300 mt-4 leading-relaxed">
                  {selectedProduct.description ||
                    "Handcrafted floral arrangement curated by BloomCraft's boutique florists."}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-col gap-2.5">
                <Link
                  to="/explore"
                  className="w-full text-center py-2.5 rounded-full bg-[#e9c349] text-black font-bold text-xs uppercase tracking-[2px] hover:bg-[#f5d76e] transition"
                >
                  Shop in Explore
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemove(selectedProduct)}
                  className="w-full py-2.5 rounded-full border border-red-500/35 text-red-400 hover:bg-red-500/10 text-xs uppercase tracking-[2px] font-semibold transition cursor-pointer"
                >
                  Remove from Wishlist
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WishlistSection;
