
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";

const OrderSuccess = () => {
  const { state } = useLocation();
  const navigate = useNavigate();

  // Backend-il ninnu successfully create cheytha order
  const order = state?.order;

  // Order illathe direct URL open cheythal
  if (!order) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-center px-4">
        <h2 className="text-2xl text-[#d4af37] mb-3">
          Order details unavailable
        </h2>
        <p className="text-gray-300 mb-6">
          Please check your orders to see the latest status.
        </p>
        <button
          onClick={() => navigate("/")}
          className="bg-[#d4af37] text-black px-6 py-3 rounded-lg font-semibold"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  const paymentMethod = order.payment_method?.toLowerCase();

  const isCOD =
    paymentMethod === "cod" ||
    paymentMethod === "cash" ||
    paymentMethod === "cash_on_delivery";

  const paymentLabel = isCOD
    ? "Cash on Delivery"
    : "Razorpay";

  const paymentStatus = isCOD
    ? "Pay on Delivery"
    : order.payment_status === "paid"
      ? "Paid"
      : "Payment Pending";

  const orderId = order.order_number || order.id;

  const totalAmount = Number(
    order.total_amount ?? order.total ?? 0
  );

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden px-4 py-10">

      {/* Background */}
      <div className="absolute inset-0">
        <img
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuDiuZQi8OCaHlBBUW2HLmo0LPm1V0S2mwAdm2vmpFYqFbT8Mp72MasnlEBkoz75T5H43dRq7RayDbyGS-eUwV-TjjYIRjoJ2EewK_Z_ExJehWba_ZYX0khjwyNrAilNaNvMYSXwq8pQvjtewsk_T90O_nTqtF-UMKW6ZlHRqG-tydduW5iqkrlc8rZJFJ8Qyz1n02eRI0V_O9ST4_zbEiCXCkLTH08T5jq-sf0GW7ivybw_nHalMnbHnmM5Pio4jHp-QfxxpyjqdAs"
          alt="BloomCraft background"
          className="w-full h-full object-cover scale-110 opacity-40"
        />

        <div className="absolute inset-0 bg-black/80"></div>
      </div>

      {/* Success Card */}
      <div className="relative z-10 w-full max-w-md bg-black/50 backdrop-blur-xl border border-[#d4af37]/20 rounded-2xl p-8 text-center">

        <div className="w-20 h-20 mx-auto rounded-full bg-[#d4af37]/10 border border-[#d4af37]/30 flex items-center justify-center text-4xl mb-6">
          ✓
        </div>

        <h1
          className="text-4xl text-[#d4af37] mb-3"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          Order Placed!
        </h1>

        <p className="text-gray-300 mb-6">
          Thank you for shopping with BloomCraft.
          Your order has been placed successfully.
        </p>

        <div className="bg-black/40 border border-[#d4af37]/20 rounded-xl p-5 space-y-4">

          {/* Order ID */}
          <div className="flex justify-between gap-4 text-gray-300">
            <span>Order ID</span>
            <span className="text-[#d4af37] font-semibold">
              #{orderId}
            </span>
          </div>

          {/* Payment Method */}
          <div className="flex justify-between gap-4 text-gray-300">
            <span>Payment Method</span>
            <span className="text-[#d4af37] font-semibold">
              {paymentLabel}
            </span>
          </div>

          {/* Payment Status */}
          <div className="flex justify-between gap-4 text-gray-300">
            <span>Payment Status</span>
            <span className="text-[#d4af37] font-semibold">
              {paymentStatus}
            </span>
          </div>

          {/* Order Status */}
          <div className="flex justify-between gap-4 text-gray-300">
            <span>Order Status</span>
            <span className="text-[#d4af37] font-semibold capitalize">
              {order.order_status || order.status || "Confirmed"}
            </span>
          </div>

          {/* Total */}
          <div className="border-t border-[#d4af37]/20 pt-4 flex justify-between text-gray-300">
            <span>Total Amount</span>
            <span className="text-[#d4af37] font-bold text-lg">
              ₹{totalAmount.toFixed(2)}
            </span>
          </div>

        </div>

        {isCOD && (
          <p className="text-sm text-gray-300 mt-5">
            Please keep the payment ready.
            You can pay when your order is delivered.
          </p>
        )}

        <button
          onClick={() => navigate("/")}
          className="w-full mt-8 bg-[#d4af37] text-black py-3 rounded-lg font-semibold hover:bg-yellow-500 transition"
        >
          Continue Shopping
        </button>

        <button
          onClick={() => navigate("/orders")}
          className="w-full mt-3 border border-[#d4af37]/40 text-[#d4af37] py-3 rounded-lg font-semibold hover:bg-[#d4af37]/10 transition"
        >
          View My Orders
        </button>

      </div>
    </div>
  );
};

export default OrderSuccess;
