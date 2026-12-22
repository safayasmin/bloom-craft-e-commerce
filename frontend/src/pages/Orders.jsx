
import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/authApi";
import { resolveProductImageUrl } from "../services/productApi";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    if (!user || user?.status === "Blocked") {
      setLoading(false);
      return;
    }

    const fetchOrders = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await api.get("/orders/my/");
        setOrders(res.data);
      } catch (err) {
        console.error("Error fetching orders:", err);
        setError(
          err.response?.data?.detail ||
          "Unable to load orders. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [user]);

  if (user?.status === "Blocked") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-[#d4af37] text-xl">
        Your account has been blocked. Please contact support.
      </div>
    );
  }

  const getOrderStatusStyle = (status) => {
    const styles = {
      confirmed: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40",
      processing: "bg-blue-500/20 text-blue-400 border-blue-500/40",
      shipped: "bg-purple-500/20 text-purple-400 border-purple-500/40",
      delivered: "bg-green-500/20 text-green-400 border-green-500/40",
      cancelled: "bg-red-500/20 text-red-400 border-red-500/40",
    };

    return styles[status] || "bg-gray-500/20 text-gray-300 border-gray-500/40";
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        <img
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs"
          alt="background"
          className="w-full h-full object-cover scale-110 opacity-40"
        />
        <div className="absolute inset-0 bg-black/80" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto p-8">
        <h1 className="text-4xl font-bold text-[#d4af37] text-center mb-8">
          My Orders
        </h1>

        {loading ? (
          <div className="bg-black/50 border border-[#d4af37]/30 rounded-xl p-8 text-center">
            <p className="text-gray-300 text-lg">Loading orders...</p>
          </div>
        ) : error ? (
          <div className="bg-black/50 border border-red-500/30 rounded-xl p-8 text-center">
            <p className="text-red-400">{error}</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-black/50 backdrop-blur-xl border border-[#d4af37]/30 rounded-xl p-8 text-center">
            <p className="text-gray-300 text-lg">No Orders Yet</p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-black/50 backdrop-blur-xl border border-[#d4af37]/30 rounded-xl p-6"
              >
                <div className="flex justify-between mb-4 gap-4">
                  <div>
                    <p className="text-white">
                      <span className="text-[#d4af37] font-semibold">
                        Payment:
                      </span>{" "}
                      {order.payment_method === "cod"
                        ? "Cash on Delivery"
                        : "Razorpay"}
                    </p>

                    <p className="text-gray-400 text-sm mt-1">
                      Payment status: {order.payment_status}
                    </p>
                  </div>

                  <p className="text-white font-bold">
                    ₹{order.total_amount}
                  </p>
                </div>

                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 border-b border-gray-700 pb-3"
                    >
                      <img
                        src={resolveProductImageUrl(item.product_img)}
                        alt={item.product_name}
                        className="w-16 h-16 rounded-lg object-cover border border-[#d4af37]/30"
                      />

                      <div className="flex justify-between items-start w-full gap-3">
                        <div>
                          <h2 className="text-white font-semibold">
                            {item.product_name}
                          </h2>

                          {(item.selected_size || item.selected_color) && (
                            <p className="text-xs text-[#d4af37] mt-0.5">
                              {item.selected_size
                                ? `Size: ${item.selected_size}`
                                : ""}
                              {item.selected_flower_count
                                ? ` (${item.selected_flower_count} Flowers)`
                                : ""}
                              {item.selected_size && item.selected_color
                                ? " · "
                                : ""}
                              {item.selected_color
                                ? `Color: ${item.selected_color}`
                                : ""}
                            </p>
                          )}

                          <p className="text-gray-400">
                            ₹{item.price}
                          </p>

                          <p className="text-gray-400 text-sm">
                            Quantity: {item.quantity}
                          </p>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full border text-sm font-semibold ${getOrderStatusStyle(
                            order.order_status
                          )}`}
                        >
                          {order.order_status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 bg-black/30 border border-[#d4af37]/30 rounded-lg p-4">
                  <h2 className="text-[#d4af37] text-lg font-bold mb-3">
                    Delivery Address
                  </h2>

                  <p className="text-white">
                    <span className="font-semibold">Name:</span>{" "}
                    {order.full_name}
                  </p>

                  <p className="text-white">
                    <span className="font-semibold">Phone:</span>{" "}
                    {order.phone}
                  </p>

                  <p className="text-white">
                    <span className="font-semibold">Address:</span>{" "}
                    {order.address}
                  </p>

                  <p className="text-white">
                    <span className="font-semibold">City:</span>{" "}
                    {order.city}
                  </p>

                  <p className="text-white">
                    <span className="font-semibold">State:</span>{" "}
                    {order.state}
                  </p>

                  <p className="text-white">
                    <span className="font-semibold">Pincode:</span>{" "}
                    {order.pincode}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Orders;
