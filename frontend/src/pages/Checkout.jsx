
import React, { useState, useEffect } from "react";
import Navbar from "../component/Navbar";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useDispatch, useSelector } from "react-redux";
import { clearCart } from "../redux/cartSlice";
import { getAddresses } from "../services/addressApi";
import { resolveProductImageUrl } from "../services/productApi";
import api from "../services/authApi";

const Checkout = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const cart = useSelector((state) => state.cart.cart);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    payment: "cash",
  });

  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [addressLoading, setAddressLoading] = useState(true);
  const [isPlacing, setIsPlacing] = useState(false);

  const [popup, setPopup] = useState({
    show: false,
    message: "",
    type: "",
  });

  useEffect(() => {
    const fetchAddresses = async () => {
      try {
        const data = await getAddresses();

        const addressList = Array.isArray(data)
          ? data
          : data.results || [];

        setAddresses(addressList);

        const defaultAddress = addressList.find(
          (address) => address.is_default
        );

        if (defaultAddress) {
          setSelectedAddress(String(defaultAddress.id));
        }
      } catch (error) {
        console.error("Address fetch failed:", error);
      } finally {
        setAddressLoading(false);
      }
    };

    if (user) {
      fetchAddresses();
    } else {
      setAddressLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const selected = addresses.find(
      (address) => String(address.id) === selectedAddress
    );

    if (!selected) return;

    setForm((prev) => ({
      ...prev,
      fullName: selected.full_name,
      phone: selected.phone,
      address: [
        selected.house_name,
        selected.street,
      ].filter(Boolean).join(", "),
      city: selected.city,
      state: selected.state,
      pincode: selected.pincode,
    }));
  }, [selectedAddress, addresses]);

  const showPopup = (message, type) => {
    setPopup({
      show: true,
      message,
      type,
    });

    setTimeout(() => {
      setPopup({
        show: false,
        message: "",
        type: "",
      });
    }, 2500);
  };

  const getItemUnitPrice = (item) =>
    Number(item.unit_price ?? item.variant?.price ?? item.product?.price ?? 0);

  const total = cart.reduce(
    (sum, item) => sum + getItemUnitPrice(item) * item.quantity,
    0
  );

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (name !== "payment") {
      setSelectedAddress("");
    }
  };

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleSubmit = async () => {
    if (isPlacing) return;
    if (
      !form.fullName.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.state.trim() ||
      !form.pincode.trim()
    ) {
      showPopup("Please fill all shipping details.", "error");
      return;
    }

    if (!/^\d{10}$/.test(form.phone)) {
      showPopup("Please enter a valid 10-digit phone number.", "error");
      return;
    }

    if (!/^\d{6}$/.test(form.pincode)) {
      showPopup("Please enter a valid 6-digit pincode.", "error");
      return;
    }

    if (!cart.length) {
      showPopup("Your cart is empty.", "error");
      return;
    }

    if (form.payment === "cash") {
      setIsPlacing(true);
      try {
        const response = await api.post("/orders/cod/create/", {
          full_name: form.fullName.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
        });

        if (response.status === 201) {
  dispatch(clearCart());

  navigate("/order-success", {
    state: {
      payment: "Cash on Delivery",
      total: response.data.total_amount,
      orderNumber: response.data.order_number,
    },
  });
}

      } catch (error) {
        console.error("COD order failed:", error);

        const message =
          error.response?.data?.detail ||
          "Unable to place your order. Please try again.";

        showPopup(message, "error");
      } finally {
        setIsPlacing(false);
      }

      return;
    }

    if (form.payment === "razorpay") {
      setIsPlacing(true);
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setIsPlacing(false);
        showPopup("Could not load Razorpay. Check your connection.", "error");
        return;
      }

      try {
        const createRes = await api.post("/orders/razorpay/create/", {
          full_name: form.fullName.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
        });

        const data = createRes.data;

        const options = {
          key: data.key_id,
          amount: data.amount,
          currency: data.currency || "INR",
          name: "BloomCraft",
          description: "Order Payment",
          order_id: data.razorpay_order_id,
          prefill: {
            name: form.fullName || data.prefill?.name || "",
            email: data.prefill?.email || "",
            contact: form.phone || "",
          },
          theme: {
            color: "#d4af37",
          },
          handler: async function (response) {
            try {
              const verifyRes = await api.post("/orders/razorpay/verify/", {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });

              dispatch(clearCart());
              navigate("/order-success", {
                state: {
                  payment: "Razorpay",
                  total: verifyRes.data.total_amount,
                  orderNumber: verifyRes.data.order_number,
                },
              });
            } catch (verifyError) {
              const message =
                verifyError?.response?.data?.detail ||
                "Payment verification failed. Please contact support if amount was deducted.";
              showPopup(message, "error");
            } finally {
              setIsPlacing(false);
            }
          },
          modal: {
            ondismiss: function () {
              setIsPlacing(false);
              showPopup("Payment was not completed.", "error");
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on("payment.failed", function () {
          setIsPlacing(false);
          showPopup("Payment failed. Please try again.", "error");
        });
        rzp.open();
      } catch (error) {
        setIsPlacing(false);
        const message =
          error?.response?.data?.detail ||
          "Could not start Razorpay payment. Please try again.";
        showPopup(message, "error");
      }
    }
  };

  if (cart.length === 0) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen bg-[#131313] flex items-center justify-center">
          <h1 className="text-white text-3xl">
            Your cart is empty
          </h1>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />

      {popup.show && (
        <div className="fixed top-5 right-5 z-50">
          <div
            className={`px-6 py-4 rounded-lg text-white ${
              popup.type === "success"
                ? "bg-green-600"
                : "bg-red-600"
            }`}
          >
            {popup.message}
          </div>
        </div>
      )}

      <div className="min-h-screen bg-[#131313] text-white p-10">
        <h1 className="text-4xl text-center mb-10">
          Checkout
        </h1>

        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10">
          <div className="bg-black/40 p-6 rounded-xl border border-[#d4af37]/20">
            <h2 className="text-2xl mb-5">
              Shipping Details
            </h2>

            {addressLoading ? (
              <p className="text-gray-400">
                Loading addresses...
              </p>
            ) : addresses.length > 0 ? (
              <div className="mb-5 space-y-3">
                <h3 className="font-semibold">
                  Your Saved Addresses
                </h3>

                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className="block border border-gray-700 rounded-lg p-4 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="savedAddress"
                      value={address.id}
                      checked={
                        selectedAddress === String(address.id)
                      }
                      onChange={() =>
                        setSelectedAddress(String(address.id))
                      }
                    />

                    <span className="ml-2 font-semibold">
                      {address.full_name}
                    </span>

                    {address.is_default && (
                      <span className="ml-2 text-[#d4af37]">
                        Default
                      </span>
                    )}

                    <p className="text-gray-400 ml-6">
                      {address.house_name}, {address.street},{" "}
                      {address.city}, {address.state} -{" "}
                      {address.pincode}
                    </p>

                    <p className="text-gray-400 ml-6">
                      {address.phone}
                    </p>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 mb-4">
                No saved addresses found. Enter your shipping
                details below.
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedAddress("");

                setForm((prev) => ({
                  ...prev,
                  fullName: "",
                  phone: "",
                  address: "",
                  city: "",
                  state: "",
                  pincode: "",
                }));
              }}
              className="text-[#d4af37] text-sm underline mb-4"
            >
              Enter a different address
            </button>

            <div className="space-y-4">
              <input
                type="text"
                name="fullName"
                placeholder="Full Name"
                value={form.fullName}
                onChange={handleChange}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <input
                type="text"
                name="phone"
                placeholder="Phone Number"
                value={form.phone}
                onChange={handleChange}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <textarea
                name="address"
                placeholder="Address"
                value={form.address}
                onChange={handleChange}
                rows={3}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <input
                type="text"
                name="city"
                placeholder="City"
                value={form.city}
                onChange={handleChange}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <input
                type="text"
                name="state"
                placeholder="State"
                value={form.state}
                onChange={handleChange}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <input
                type="text"
                name="pincode"
                placeholder="Pincode"
                value={form.pincode}
                onChange={handleChange}
                className="w-full p-3 bg-black border border-gray-700 rounded-lg outline-none"
              />

              <div className="pt-3">
                <h3 className="mb-2 font-semibold">
                  Payment Method
                </h3>

                <label className="block mb-2">
                  <input
                    type="radio"
                    name="payment"
                    value="cash"
                    checked={form.payment === "cash"}
                    onChange={handleChange}
                  />{" "}
                  Cash on Delivery
                </label>

                <label className="block">
                  <input
                    type="radio"
                    name="payment"
                    value="razorpay"
                    checked={form.payment === "razorpay"}
                    onChange={handleChange}
                  />{" "}
                  Razorpay
                </label>
              </div>
            </div>
          </div>

          <div className="bg-black/40 p-6 rounded-xl border border-[#d4af37]/20">
            <h2 className="text-2xl mb-6">
              Order Summary
            </h2>

            <div className="space-y-6">
              {cart.map((item) => {
                const unitPrice = getItemUnitPrice(item);
                const imageUrl = resolveProductImageUrl(item.product?.img);
                return (
                <div
                  key={item.id}
                  className="flex gap-4 border-b border-gray-700 pb-4"
                >
                  <img
                    src={imageUrl}
                    alt={item.product.title}
                    className="w-24 h-24 rounded-lg object-cover"
                  />

                  <div className="flex-1">
                    <h3 className="text-lg">
                      {item.product.title}
                    </h3>

                    {(item.variant || item.selected_color) && (
                      <p className="text-xs text-[#d4af37] mt-0.5">
                        {item.variant?.size ? `Size: ${item.variant.size}` : ""}
                        {item.variant?.flower_count
                          ? ` (${item.variant.flower_count} Flowers)`
                          : ""}
                        {item.variant?.size && item.selected_color ? " · " : ""}
                        {item.selected_color
                          ? `Color: ${item.selected_color}`
                          : ""}
                      </p>
                    )}

                    <p className="text-gray-400 text-sm mt-1">
                      {item.product.description}
                    </p>

                    <p className="text-[#d4af37]">
                      ₹{unitPrice.toFixed(2)}
                    </p>

                    <p>
                      Qty: {item.quantity}
                    </p>

                    <p className="font-semibold">
                      ₹{(unitPrice * item.quantity).toFixed(2)}
                    </p>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="mt-8 border-t border-gray-700 pt-5">
              <div className="flex justify-between text-xl font-bold">
                <span>Total</span>

                <span className="text-[#d4af37]">
                  ₹{total.toFixed(2)}
                </span>
              </div>

              <button
                onClick={handleSubmit}
                className="w-full mt-6 bg-[#d4af37] text-black py-3 rounded-lg font-bold hover:bg-yellow-500 transition"
              >
                PLACE ORDER
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Checkout;
