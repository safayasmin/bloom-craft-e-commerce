import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/authApi";
import { getApiErrorMessage } from "../../utils/getApiErrorMessage";

const formatPaymentMethod = (method) => {
  if (method === "cod") return "Cash on Delivery";
  if (method === "razorpay") return "Razorpay";
  return method;
};

const formatStatus = (status) => {
  if (!status) return "";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

const OrderDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    const getOrder = async () => {
      try {
        setError("");
        const res = await api.get(
          `/admin/orders/${id}/`
        );
        if (isMounted) {
          setOrder(res.data);
        }
      } catch (error) {
        console.error("Error fetching order details:", error);
        if (isMounted) {
          setError(
            getApiErrorMessage(
              error,
              "Failed to load order details."
            )
          );
        }
      }
    };

    getOrder();
    return () => {
      isMounted = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128]">
        <h1 className="text-red-400 text-3xl">
          {error}
        </h1>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128]">
        <h1 className="text-[#d4af37] text-3xl">
          Loading...
        </h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#222222] via-[#2d2823] to-[#3a3128] p-8">

      {/* Heading */}

      <div className="flex justify-between items-center mb-8">

        <div>

          <h1 className="text-4xl font-bold text-[#d4af37]">
            Order Details
          </h1>

          <p className="text-gray-400 mt-2">
            View complete order information
          </p>

        </div>

        <button
          onClick={() => navigate("/admin/orders")}
          className="bg-[#d4af37] hover:bg-[#c19a2b] text-black font-semibold px-6 py-3 rounded-xl"
        >
          Back
        </button>

      </div>

      {/* Customer */}

      <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6 mb-6">

        <h2 className="text-2xl text-[#d4af37] font-bold mb-5">
          Customer Information
        </h2>

        <div className="grid md:grid-cols-2 gap-6">

          <div>

            <p className="text-gray-400">Username</p>

            <p className="text-white text-lg">
              {order.username}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Email</p>

            <p className="text-white text-lg">
              {order.email}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Order Number</p>

            <p className="text-white text-lg">
              {order.order_number}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Payment</p>

            <p className="text-white text-lg">
              {formatPaymentMethod(
                order.payment_method
              )}
            </p>

            <p className="text-sm text-gray-500 capitalize">
              {order.payment_status}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Status</p>

            <p
              className={`font-bold text-lg
                ${
                  order.order_status === "delivered"
                    ? "text-green-500"
                    : order.order_status === "cancelled"
                    ? "text-red-500"
                    : order.order_status === "shipped"
                    ? "text-blue-400"
                    : "text-yellow-400"
                }`}
            >
              {formatStatus(order.order_status)}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Order Date</p>

            <p className="text-white">
              {new Date(
                order.created_at
              ).toLocaleString()}
            </p>

          </div>

          <div>

            <p className="text-gray-400">Items</p>

            <p className="text-white text-lg">
              {order.item_count ?? 0}
            </p>

          </div>

          <div>

            <p className="text-gray-400">
              Grand Total
            </p>

            <p className="text-[#d4af37] text-2xl font-bold">
              ₹{order.total_amount}
            </p>

          </div>

        </div>

      </div>

      {/* Address */}

      <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl p-6 mb-6">

        <h2 className="text-2xl text-[#d4af37] font-bold mb-5">
          Delivery Address
        </h2>

        <div className="space-y-2 text-white">

          <p>
            <span className="text-[#d4af37]">
              Name :
            </span>{" "}
            {order.full_name}
          </p>

          <p>
            <span className="text-[#d4af37]">
              Phone :
            </span>{" "}
            {order.phone}
          </p>

          <p>
            <span className="text-[#d4af37]">
              Address :
            </span>{" "}
            {order.address}
          </p>

          <p>
            <span className="text-[#d4af37]">
              City :
            </span>{" "}
            {order.city}
          </p>

          <p>
            <span className="text-[#d4af37]">
              State :
            </span>{" "}
            {order.state}
          </p>

          <p>
            <span className="text-[#d4af37]">
              Pincode :
            </span>{" "}
            {order.pincode}
          </p>

        </div>

      </div>

      {/* Products */}

      <div className="bg-[#111] border border-[#d4af37]/20 rounded-2xl overflow-hidden">

        <h2 className="text-2xl text-[#d4af37] font-bold p-6">
          Ordered Products
        </h2>

        <table className="w-full">

          <thead className="bg-black text-[#d4af37]">

            <tr>

              <th className="p-5 text-left">
                Image
              </th>

              <th className="p-5 text-left">
                Product
              </th>

              <th className="p-5 text-left">
                Price
              </th>

              <th className="p-5 text-left">
                Qty
              </th>

              <th className="p-5 text-left">
                Total
              </th>

            </tr>

          </thead>

          <tbody>

            {order.items?.map((item) => (

              <tr
                key={item.id}
                className="border-b border-[#d4af37]/10 hover:bg-[#1b1611]"
              >

                <td className="p-5">

                  <img
                    src={item.product_img}
                    alt={item.product_name}
                    className="w-20 h-20 rounded-lg object-cover"
                  />

                </td>

                <td className="p-5 text-white">
                  <div>{item.product_name}</div>
                  {(item.selected_size || item.selected_color) && (
                    <div className="text-xs text-[#d4af37] mt-1">
                      {item.selected_size ? `Size: ${item.selected_size}` : ""}
                      {item.selected_flower_count
                        ? ` (${item.selected_flower_count} Flowers)`
                        : ""}
                      {item.selected_size && item.selected_color ? " · " : ""}
                      {item.selected_color ? `Color: ${item.selected_color}` : ""}
                    </div>
                  )}
                </td>

                <td className="p-5 text-white">
                  ₹{item.price}
                </td>

                <td className="p-5 text-white">
                  {item.quantity}
                </td>

                <td className="p-5 text-[#d4af37] font-bold">
                  ₹{item.subtotal}
                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

    </div>
  );
};

export default OrderDetails;