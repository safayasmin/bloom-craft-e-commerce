import { useState } from "react";
import { Link } from "react-router-dom";
import { FiEye, FiMapPin, FiPackage, FiX } from "../../component/Icons";

const ORDER_STATUS_STYLES = {
  Pending: {
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    dot: "bg-amber-400",
  },
  Processing: {
    badge: "bg-blue-500/15 text-blue-300 border-blue-500/40",
    dot: "bg-blue-400",
  },
  Shipped: {
    badge: "bg-purple-500/15 text-purple-300 border-purple-500/40",
    dot: "bg-purple-400",
  },
  Delivered: {
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    dot: "bg-emerald-400",
  },
  Cancelled: {
    badge: "bg-red-500/15 text-red-300 border-red-500/40",
    dot: "bg-red-400",
  },
};

const PAYMENT_STATUS_STYLES = {
  Paid: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Refunded: "bg-gray-500/20 text-gray-300 border-gray-500/30",
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const OrdersSection = ({ orders }) => {
  const [selectedOrder, setSelectedOrder] = useState(null);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-6 border-b border-[#e9c349]/15">
        <div>
          <p className="text-xs uppercase tracking-[3px] text-[#e9c349] mb-1">
            Order History
          </p>
          <h2
            className="text-2xl sm:text-3xl text-white font-semibold"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            My Orders
          </h2>
        </div>

        <span className="text-xs uppercase tracking-[2px] text-gray-400">
          {orders.length} {orders.length === 1 ? "Order" : "Orders"}
        </span>
      </div>

      {/* Empty State or Orders List */}
      {orders.length === 0 ? (
        <div className="bg-[#181818]/70 border border-dashed border-[#e9c349]/30 rounded-2xl p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#e9c349]/10 border border-[#e9c349]/30 flex items-center justify-center text-[#e9c349]">
            <FiPackage size={26} />
          </div>
          <h3
            className="text-xl text-white mb-2"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            No Orders Yet
          </h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto mb-6">
            You haven&apos;t placed an order yet. Discover our handcrafted floral
            collections to send something unforgettable.
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#e9c349] text-black text-xs uppercase tracking-[2px] font-bold hover:bg-[#f5d76e] transition"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusStyle =
              ORDER_STATUS_STYLES[order.orderStatus] ||
              ORDER_STATUS_STYLES.Pending;
            const paymentStyle =
              PAYMENT_STATUS_STYLES[order.paymentStatus] ||
              PAYMENT_STATUS_STYLES.Pending;

            return (
              <div
                key={order.id}
                className="bg-[#181818]/85 border border-[#e9c349]/15 hover:border-[#e9c349]/40 rounded-2xl p-5 sm:p-6 transition duration-300"
              >
                {/* Top Summary Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                    <div>
                      <span className="text-[11px] uppercase tracking-[2px] text-gray-400 block">
                        Order ID
                      </span>
                      <span className="text-white font-semibold text-sm sm:text-base">
                        #{order.id}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] uppercase tracking-[2px] text-gray-400 block">
                        Order Date
                      </span>
                      <span className="text-[#f5e6d3] text-sm">
                        {formatDate(order.orderDate)}
                      </span>
                    </div>
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium ${paymentStyle}`}
                    >
                      Payment: {order.paymentStatus}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${statusStyle.badge}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${statusStyle.dot}`}
                      />
                      {order.orderStatus}
                    </span>
                  </div>
                </div>

                {/* Product Details Preview */}
                <div className="py-4 space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={item.img}
                          alt={item.title}
                          loading="lazy"
                          className="w-14 h-14 rounded-xl object-cover border border-[#d4af37]/30 shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-white font-medium text-sm sm:text-base truncate">
                            {item.title}
                          </h4>
                          {(item.selectedSize || item.selectedColor) && (
                            <p className="text-[11px] text-[#e9c349]">
                              {item.selectedSize ? `Size: ${item.selectedSize}` : ""}
                              {item.selectedFlowerCount
                                ? ` (${item.selectedFlowerCount} Flowers)`
                                : ""}
                              {item.selectedSize && item.selectedColor ? " · " : ""}
                              {item.selectedColor
                                ? `Color: ${item.selectedColor}`
                                : ""}
                            </p>
                          )}
                          <p className="text-xs text-gray-400">
                            Qty: {item.quantity} × ₹{item.price}
                          </p>
                        </div>
                      </div>

                      <span className="text-sm text-[#f5e6d3] font-medium shrink-0">
                        ₹{item.price * item.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Footer Total & View Details */}
                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-[2px] text-gray-400 mr-2">
                      Total Amount:
                    </span>
                    <span className="text-xl font-bold text-[#e9c349]">
                      ₹{order.totalAmount}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border border-[#e9c349] text-[#e9c349] hover:bg-[#e9c349] hover:text-black transition text-xs uppercase tracking-[2px] font-semibold cursor-pointer self-start sm:self-auto"
                  >
                    <FiEye size={14} />
                    View Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-[#181818] border border-[#d4af37]/40 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs uppercase tracking-[2px] text-[#e9c349]">
                  Order Summary
                </p>
                <h3
                  className="text-2xl text-white font-semibold mt-1"
                  style={{ fontFamily: "Playfair Display, serif" }}
                >
                  #{selectedOrder.id}
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  Placed on {formatDate(selectedOrder.orderDate)}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
                className="p-2 text-gray-400 hover:text-white transition cursor-pointer"
              >
                <FiX size={20} />
              </button>
            </div>

            {/* Statuses & Payment */}
            <div className="grid grid-cols-2 gap-3 bg-[#121212] p-4 rounded-2xl border border-white/5">
              <div>
                <span className="text-[11px] uppercase tracking-[1.5px] text-gray-400 block">
                  Order Status
                </span>
                <span className="text-sm font-semibold text-white mt-1 inline-block">
                  {selectedOrder.orderStatus}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-[1.5px] text-gray-400 block">
                  Payment Status
                </span>
                <span className="text-sm font-semibold text-[#e9c349] mt-1 inline-block">
                  {selectedOrder.paymentStatus} ({selectedOrder.paymentMethod})
                </span>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3">
              <h4 className="text-xs uppercase tracking-[2px] text-[#c9a66b]">
                Items Ordered
              </h4>
              {selectedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 bg-[#121212] p-3 rounded-xl border border-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.img}
                      alt={item.title}
                      className="w-12 h-12 rounded-lg object-cover border border-[#d4af37]/30 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm text-white font-medium truncate">
                        {item.title}
                      </p>
                      {(item.selectedSize || item.selectedColor) && (
                        <p className="text-[11px] text-[#e9c349]">
                          {item.selectedSize ? `Size: ${item.selectedSize}` : ""}
                          {item.selectedFlowerCount
                            ? ` (${item.selectedFlowerCount} Flowers)`
                            : ""}
                          {item.selectedSize && item.selectedColor ? " · " : ""}
                          {item.selectedColor ? `Color: ${item.selectedColor}` : ""}
                        </p>
                      )}
                      <p className="text-xs text-gray-400">
                        Qty {item.quantity} × ₹{item.price}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-[#e9c349] shrink-0">
                    ₹{item.price * item.quantity}
                  </p>
                </div>
              ))}
            </div>

            {/* Shipping Address */}
            {selectedOrder.shippingAddress && (
              <div className="bg-[#121212] p-4 rounded-2xl border border-white/5 space-y-1 text-sm text-gray-300">
                <div className="flex items-center gap-2 text-[#e9c349] text-xs uppercase tracking-[2px] mb-2">
                  <FiMapPin size={14} />
                  <span>Delivery Address</span>
                </div>
                <p className="text-white font-medium">
                  {selectedOrder.shippingAddress.fullName}
                </p>
                <p>{selectedOrder.shippingAddress.houseName}</p>
                <p>{selectedOrder.shippingAddress.street}</p>
                <p>
                  {selectedOrder.shippingAddress.city},{" "}
                  {selectedOrder.shippingAddress.state} —{" "}
                  {selectedOrder.shippingAddress.pinCode}
                </p>
                <p>{selectedOrder.shippingAddress.country}</p>
                <p className="text-xs text-[#c9a66b] pt-1">
                  Phone: {selectedOrder.shippingAddress.phone}
                </p>
              </div>
            )}

            {/* Total */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <span className="text-sm uppercase tracking-[2px] text-gray-300">
                Total Paid
              </span>
              <span className="text-2xl font-bold text-[#e9c349]">
                ₹{selectedOrder.totalAmount}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersSection;
