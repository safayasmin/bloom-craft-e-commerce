import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Navbar from "../../component/Navbar";
import Footer from "../../component/Footer";
import { useAuth } from "../../contexts/AuthContext";
import {
  FiHeart,
  FiLogOut,
  FiMapPin,
  FiPackage,
  FiUser,
} from "../../component/Icons";

import { getAddresses } from "../../services/addressApi";
import { getMyOrders } from "../../services/orderApi";

// import {
//   MOCK_PROFILE,
//   MOCK_ORDERS,
//   MOCK_WISHLIST,
// } from "../../data/profileDashboardMock";
import { MOCK_PROFILE } from "../../data/profileDashboardMock";
import {
  getWishlist,
  removeFromWishlist,
} from "../../services/wishlistApi";



import ProfileSection from "./ProfileSection";
import AddressSection from "./AddressSection";
import WishlistSection from "./WishlistSection";
import OrdersSection from "./OrdersSection";


const NAV_ITEMS = [
  { id: "profile", label: "Profile", icon: FiUser },
  { id: "address", label: "Address", icon: FiMapPin },
  { id: "wishlist", label: "Wishlist", icon: FiHeart },
  { id: "orders", label: "Orders", icon: FiPackage },
];

const ProfileDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("profile");

  // API-ready local state initialized from temporary mock data
  // (hydrates username/email from logged-in user when available)
const [profile, setProfile] = useState(() => ({
  ...MOCK_PROFILE,
  username: user?.username || MOCK_PROFILE.username,
  email: user?.email || MOCK_PROFILE.email,
  phone: user?.phone || MOCK_PROFILE.phone,
  avatar: user?.avatar || MOCK_PROFILE.avatar,
}));


useEffect(() => {
  if (!user) return;

  setProfile((prev) => ({
    ...prev,
    username: user.username || prev.username,
    email: user.email || prev.email,
    phone: user.phone || "",
    avatar: user.avatar || "",
  }));
}, [user]);

const [addresses, setAddresses] = useState([]);

const [wishlist, setWishlist] = useState([]);
const [orders, setOrders] = useState([]);
// ---------

useEffect(() => {
  const fetchAddresses = async () => {
    if (!user) return;

    try {
      const data = await getAddresses();

      const addressList = Array.isArray(data)
        ? data
        : data.results || [];

      const formattedAddresses = addressList.map((address) => ({
        id: address.id,
        fullName: address.full_name,
        phone: address.phone,
        houseName: address.house_name,
        street: address.street,
        city: address.city,
        state: address.state,
        pinCode: address.pincode,
        country: address.country,
        isDefault: address.is_default,
      }));

      setAddresses(formattedAddresses);
    } catch (error) {
      console.error("Address fetch failed:", error);
    }
  };

  fetchAddresses();
}, [user]);


useEffect(() => {
  if (!user) {
    setWishlist([]);
    return;
  }

  let isMounted = true;

  const fetchWishlist = async () => {
    try {
      const data = await getWishlist();

      const items = Array.isArray(data)
        ? data
        : data.results || [];

      const formattedWishlist = items.map((item) => ({
        ...item.product,
        id: item.id,
      }));

      if (isMounted) {
        setWishlist(formattedWishlist);
      }
    } catch (error) {
      console.error("Wishlist fetch failed:", error);
    }
  };

  fetchWishlist();

  return () => {
    isMounted = false;
  };
}, [user]);


// const [wishlist, setWishlist] = useState([]);
// const [orders, setOrders] = useState([]);


useEffect(() => {
  if (!user) {
    setOrders([]);
    return;
  }

  let isMounted = true;

  const fetchOrders = async () => {
    try {
      const data = await getMyOrders();

      const orderList = Array.isArray(data)
        ? data
        : data.results || [];

      const formattedOrders = orderList.map((order) => ({
        id: order.order_number,
        orderDate: order.created_at,
        orderStatus:
          order.order_status?.charAt(0).toUpperCase() +
          order.order_status?.slice(1),
        paymentStatus:
          order.payment_status?.charAt(0).toUpperCase() +
          order.payment_status?.slice(1),
        paymentMethod: order.payment_method,
        totalAmount: order.total_amount,
        items: order.items.map((item) => ({
          id: item.id,
          title: item.product_name,
          img: item.product_img,
          selectedSize: item.selected_size,
          selectedFlowerCount: item.selected_flower_count,
          selectedColor: item.selected_color,
          quantity: item.quantity,
          price: item.price,
        })),
        shippingAddress: {
          fullName: order.full_name,
          phone: order.phone,
          houseName: order.address,
          street: "",
          city: order.city,
          state: order.state,
          pinCode: order.pincode,
          country: "India",
        },
      }));

      if (isMounted) {
        setOrders(formattedOrders);
      }
    } catch (error) {
      console.error("Orders fetch failed:", error);
    }
  };

  fetchOrders();

  return () => {
    isMounted = false;
  };
}, [user]);


 const handleRemoveWishlist = async (id) => {
  try {
    await removeFromWishlist(id);

    setWishlist((prev) =>
      prev.filter((item) => item.id !== id)
    );
  } catch (error) {
    console.error("Wishlist removal failed:", error);
    throw error;
  }
};


  const handleLogout = () => {
    logout();
    navigate("/home");
  };

  return (
    <div className="min-h-screen bg-[#131313] text-[#e2e2e2] flex flex-col">
      <Navbar />

      <main className="relative flex-1 overflow-hidden py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
        {/* Ambient Floral Gold Glow matching Curatedcln */}
        <div className="pointer-events-none absolute -top-24 left-0 w-72 h-72 bg-[#d4af37]/10 blur-[130px] rounded-full" />
        <div className="pointer-events-none absolute bottom-0 right-0 w-80 h-80 bg-[#d4af37]/10 blur-[130px] rounded-full" />

        <div className="relative z-10 max-w-7xl mx-auto space-y-6 sm:space-y-8">
          {/* Top Customer Sanctuary Header */}
          <div className="bg-[#181818]/90 backdrop-blur-xl border border-[#e9c349]/20 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-full overflow-hidden border border-[#e9c349]/60 bg-[#0f0f0f] shrink-0">
                <img
                  src={profile.avatar}
                  alt={profile.username}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[3px] text-[#e9c349]">
                  BloomCraft Member
                </p>
                <h1
                  className="text-2xl sm:text-3xl text-white font-semibold truncate"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  Welcome, {profile.username}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-red-500/35 text-red-400 hover:bg-red-500/10 transition text-xs uppercase tracking-[2px] font-semibold cursor-pointer self-start sm:self-auto"
            >
              <FiLogOut size={15} />
              Logout
            </button>
          </div>

          {/* Mobile & Tablet Compact Navigation */}
          <nav
            aria-label="Customer Dashboard Navigation"
            className="lg:hidden grid grid-cols-4 gap-2 bg-[#181818]/90 border border-[#e9c349]/20 rounded-2xl p-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? "bg-[#e9c349] text-black font-bold shadow-[0_0_20px_rgba(233,195,73,0.25)]"
                      : "text-gray-300 hover:text-[#e9c349] hover:bg-white/5"
                  }`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Sidebar + Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left Sidebar Navigation (ONLY 4 options) */}
            <aside className="hidden lg:block lg:col-span-3 sticky top-28">
              <nav
                aria-label="Customer Dashboard Navigation"
                className="bg-[#181818]/90 backdrop-blur-xl border border-[#e9c349]/20 rounded-3xl p-4 space-y-2 shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-sm tracking-wide transition duration-300 cursor-pointer ${
                        isActive
                          ? "bg-gradient-to-r from-[#e9c349]/20 to-[#e9c349]/5 text-[#e9c349] border border-[#e9c349]/40 font-semibold shadow-[0_0_20px_rgba(233,195,73,0.08)]"
                          : "text-gray-300 hover:text-[#f5e6d3] hover:bg-white/5 border border-transparent"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </span>

                      {item.id === "wishlist" && wishlist.length > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                            isActive
                              ? "bg-[#e9c349] text-black"
                              : "bg-white/10 text-gray-300"
                          }`}
                        >
                          {wishlist.length}
                        </span>
                      )}

                      {item.id === "orders" && orders.length > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                            isActive
                              ? "bg-[#e9c349] text-black"
                              : "bg-white/10 text-gray-300"
                          }`}
                        >
                          {orders.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Main Dashboard Content Area */}
            <section className="lg:col-span-9 bg-[#151515]/90 backdrop-blur-xl border border-[#e9c349]/20 rounded-3xl p-5 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4)] min-h-[520px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22 }}
                >
                  {activeTab === "profile" && (
                    <ProfileSection
                      profile={profile}
                      onUpdateProfile={setProfile}
                    />
                  )}

                  {activeTab === "address" && (
                    <AddressSection
                      addresses={addresses}
                      onUpdateAddresses={setAddresses}
                    />
                  )}

                  {activeTab === "wishlist" && (
                    <WishlistSection
                      wishlist={wishlist}
                      onRemoveWishlist={handleRemoveWishlist}
                    />
                  )}

                  {activeTab === "orders" && <OrdersSection orders={orders} />}
                </motion.div>
              </AnimatePresence>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ProfileDashboard;
