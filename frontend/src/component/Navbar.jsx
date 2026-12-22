import { useState } from "react";
import { FiHeart, FiShoppingCart, FiUser, FiMenu, FiX } from "./Icons";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useAuth } from "../contexts/AuthContext";

const Navbar = () => {
  const wishlist = useSelector((state) => state.wishlist.wishlist);
  const cart = useSelector((state) => state.cart.cart);

  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);

  const totalCartCount = user
    ? (Array.isArray(cart) ? cart : []).reduce(
        (sum, item) => sum + (Number(item.quantity) || 0),
        0
      )
    : 0;

  if (loading) {
    return (
      <nav className="sticky top-0 z-50 h-20 bg-[#04070D]/95 backdrop-blur-xl border-b border-white/10" />
    );
  }

  const handleProtectedRoute = (path, action) => {
    if (!user) {
      navigate("/login", {
        state: {
          from: path,
          action,
        },
      });
      return;
    }

    navigate(path);
  };

  return (
    <nav className="sticky top-0 z-50 bg-[#04070D]/95 backdrop-blur-2xl border-b border-[#e9c349]/20 px-4 sm:px-6 lg:px-10 py-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        {/* Mobile Hamburger & Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen(!menuOpen)}
            className="lg:hidden p-2 text-[#f5e6d3] hover:text-[#e9c349] transition focus:outline-none"
          >
            {menuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>

          <h1
            onClick={() => navigate("/home")}
            className="cursor-pointer text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-wide text-[#f5e6d3] hover:text-[#e9c349] transition"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            BloomCraft
          </h1>
        </div>

        {/* Desktop Navigation */}
        <div
          className="hidden lg:flex items-center gap-8 text-[14px] tracking-[2px] font-medium"
          style={{ fontFamily: "Inter, sans-serif" }}
        >
          <Link className="hover:text-[#e9c349] transition py-1" to="/home">
            HOME
          </Link>
          <Link className="hover:text-[#e9c349] transition py-1" to="/explore">
            EXPLORE
          </Link>
          <Link className="hover:text-[#e9c349] transition py-1" to="/category">
            CATEGORIES
          </Link>
          <Link className="hover:text-[#e9c349] transition py-1" to="/about">
            ABOUT
          </Link>
          <Link className="hover:text-[#e9c349] transition py-1" to="/orders">
            ORDERS
          </Link>
        </div>

        {/* Action Icons */}
        <div className="flex items-center gap-3 sm:gap-5">
          {/* Wishlist */}
          <button
            type="button"
            aria-label="View wishlist"
            onClick={() => handleProtectedRoute("/wishlist", "wishlist")}
            className="relative p-2 cursor-pointer hover:text-[#e9c349] text-[#f5e6d3] transition"
          >
            <FiHeart size={22} />
            <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] rounded-full flex items-center justify-center font-bold px-1">
              {user ? wishlist?.length || 0 : 0}
            </span>
          </button>

          {/* Cart */}
          <button
            type="button"
            aria-label="View shopping cart"
            onClick={() => handleProtectedRoute("/cart", "cart")}
            className="relative flex items-center gap-1.5 sm:gap-2 border border-[#e9c349] text-[#f5e6d3] px-3 sm:px-4 py-1.5 sm:py-2 rounded-full cursor-pointer hover:bg-[#e9c349] hover:text-black transition duration-300"
          >
            <FiShoppingCart size={18} />
            <span className="uppercase tracking-wider text-xs hidden sm:inline">
              Cart
            </span>
            <span className="bg-[#e9c349] text-black text-[10px] min-w-[18px] h-[18px] rounded-full flex items-center justify-center font-bold sm:static ml-1">
              {totalCartCount}
            </span>
          </button>

          {/* User Profile Icon */}
          <div className="relative">
            {!user ? (
              <button
                type="button"
                aria-label="Sign in"
                onClick={() =>
                  navigate("/login", {
                    state: { from: "/home" },
                  })
                }
                className="p-2 text-[#f5e6d3] hover:text-[#e9c349] transition cursor-pointer"
              >
                <FiUser size={22} />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Open customer profile dashboard"
                onClick={() =>
                  navigate(
                    user.role === "admin" ? "/admin/dashboard" : "/profile"
                  )
                }
                className="p-2 text-[#f5e6d3] hover:text-[#e9c349] transition focus:outline-none cursor-pointer"
              >
                <FiUser size={22} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {menuOpen && (
        <div className="lg:hidden mt-4 pt-4 border-t border-[#e9c349]/20 flex flex-col gap-3 px-2 text-sm tracking-[2px]">
          <Link
            className="text-[#f5e6d3] hover:text-[#e9c349] py-2 transition"
            to="/home"
            onClick={() => setMenuOpen(false)}
          >
            HOME
          </Link>
          <Link
            className="text-[#f5e6d3] hover:text-[#e9c349] py-2 transition"
            to="/explore"
            onClick={() => setMenuOpen(false)}
          >
            EXPLORE
          </Link>
          <Link
            className="text-[#f5e6d3] hover:text-[#e9c349] py-2 transition"
            to="/category"
            onClick={() => setMenuOpen(false)}
          >
            CATEGORIES
          </Link>
          <Link
            className="text-[#f5e6d3] hover:text-[#e9c349] py-2 transition"
            to="/about"
            onClick={() => setMenuOpen(false)}
          >
            ABOUT
          </Link>
          <Link
            className="text-[#f5e6d3] hover:text-[#e9c349] py-2 transition"
            to="/orders"
            onClick={() => setMenuOpen(false)}
          >
            ORDERS
          </Link>
          {user && (
            <>
              <Link
                className="text-[#e9c349] hover:text-[#f5e6d3] py-2 transition"
                to={user.role === "admin" ? "/admin/dashboard" : "/profile"}
                onClick={() => setMenuOpen(false)}
              >
                PROFILE
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                  navigate("/home");
                }}
                className="text-left text-red-400 hover:text-red-300 py-2 transition cursor-pointer"
              >
                LOGOUT
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
