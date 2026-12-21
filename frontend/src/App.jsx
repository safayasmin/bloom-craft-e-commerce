import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { lazy, Suspense, useEffect } from "react";
import { useDispatch } from "react-redux";
import { getCart } from "./services/cartApi";
import { getWishlist } from "./services/wishlistApi";

import { setCart } from "./redux/cartSlice";
import { setWishlist } from "./redux/wishlistSlice";
import { useAuth } from "./contexts/AuthContext";
import PageLoader from "./component/PageLoader";
import ScrollToTop from "./component/ScrollToTop";

import ForgotPassword from "./pages/ForgotPassword";
import VerifyResetOTP from "./pages/VerifyResetOTP";
import ResetPassword from "./pages/ResetPassword";

// Lazy-loaded public & shop routes
const Home = lazy(() => import("./component/Home"));
const Category = lazy(() => import("./category/Category"));
const About = lazy(() => import("./about/About"));
const CategoryPage = lazy(() => import("./pages/CategoryPages"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const ExploreHome = lazy(() => import("./explore/Explorehome"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Orders = lazy(() => import("./pages/Orders"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const Razorpay = lazy(() => import("./pages/Razorpay"));
const ProfileDashboard = lazy(() => import("./pages/profile/ProfileDashboard"));
const Login = lazy(() => import("./Authentication/Login"));
const Register = lazy(() => import("./Authentication/Register"));
const VerifyEmail = lazy(() => import("./Authentication/VerifyEmail"));

// Route guards
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminProtectedRoute from "./routes/AdminProtectedRoute";

// Lazy-loaded admin routes
const AdminLayout = lazy(() => import("./admin/components/AdminLayout"));
const Dashboard = lazy(() => import("./admin/dashboard/Dashboard"));
const Products = lazy(() => import("./admin/products/Products"));
const AddProduct = lazy(() => import("./admin/products/AddProduct"));
const EditProduct = lazy(() => import("./admin/products/EditProduct"));
const Users = lazy(() => import("./admin/users/Users"));
const AdminOrders = lazy(() => import("./admin/orders/AdminOrders"));
const OrderDetails = lazy(() => import("./admin/orders/OrderDetails"));
const Safa = lazy(() => import("./admin/Safa"));




function App() {
  const { user } = useAuth();
  const dispatch = useDispatch();

  

useEffect(() => {
  if (!user) {
    dispatch(setCart([]));
    dispatch(setWishlist([]));
    return;
  }

  let isMounted = true;

  const loadUserData = async () => {
    try {
      const [cartData, wishlistData] = await Promise.all([
        getCart(),
        getWishlist(),
      ]);

      if (isMounted) {
        dispatch(setCart(cartData));
        dispatch(setWishlist(wishlistData));
      }
    } catch (error) {
      console.error("Error loading user cart/wishlist:", error);
    }
  };

  loadUserData();

  return () => {
    isMounted = false;
  };
}, [user, dispatch]);


  return (
    <>
      <Toaster position="top-right" />
      <BrowserRouter>
  <ScrollToTop />

  <Suspense fallback={<PageLoader />}>
    <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/category" element={<Category />} />
            <Route path="/about" element={<About />} />
            
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfileDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="/products/:id" element={<ProductDetails />} />
            <Route path="/:category" element={<CategoryPage />} />
            <Route path="/explore" element={<ExploreHome />} />

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            <Route path="/verify-reset-otp" element={<VerifyResetOTP />} />

            <Route path="/reset-password" element={<ResetPassword />} />

            <Route
              path="/wishlist"
              element={
                <ProtectedRoute>
                  <Wishlist />
                </ProtectedRoute>
              }
            />

            <Route
              path="/cart"
              element={
                <ProtectedRoute>
                  <Cart />
                </ProtectedRoute>
              }
            />

            <Route
              path="/checkout"
              element={
                <ProtectedRoute>      
                  <Checkout />
                </ProtectedRoute>
              }
            />

            <Route path="/razorpay" element={<Razorpay />} />
            <Route path="/order-success" element={<OrderSuccess />} />
            <Route path="/orders" element={<Orders />} />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <AdminProtectedRoute>
                  <AdminLayout />
                </AdminProtectedRoute>
              }
            >
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="products" element={<Products />} />
              <Route path="add-product" element={<AddProduct />} />
              <Route path="edit-product/:id" element={<EditProduct />} />
              <Route path="users" element={<Users />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="orders/:id" element={<OrderDetails />} />
              <Route path="safa" element={<Safa />} />

              
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default App;
