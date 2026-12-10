
import { useEffect } from "react";
import Navbar from "../component/Navbar";

import {
  getCart,
  updateCartItem,
  removeCartItem,
} from "../services/cartApi";

import { useDispatch, useSelector } from "react-redux";
import {
  removeFromCart,
  setCart,
  updateCartQuantity,
} from "../redux/cartSlice";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const Cart = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart.cart);

  // Fetch cart from Django backend
  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let isMounted = true;

    const loadCart = async () => {
      try {
        const data = await getCart();

        if (isMounted) {
          dispatch(setCart(data));
        }
      } catch (error) {
        console.error("Error loading cart:", error);
      }
    };

    loadCart();

    return () => {
      isMounted = false;
    };
  }, [user, dispatch, navigate]);

  // Total items
  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // Total price
  const totalPrice = cart.reduce(
    (total, item) =>
      total + Number(item.product.price) * item.quantity,
    0
  );

  // Remove item from PostgreSQL
  const handleRemove = async (id) => {
    try {
      await removeCartItem(id);
      dispatch(removeFromCart(id));
    } catch (error) {
      console.error("Error removing cart item:", error);
    }
  };

  // Increase quantity in PostgreSQL
  const handleIncrease = async (item) => {
    try {
      const updatedItem = await updateCartItem(
        item.id,
        item.quantity + 1
      );

      dispatch(
        updateCartQuantity({
          id: updatedItem.id,
          quantity: updatedItem.quantity,
        })
      );
    } catch (error) {
      console.error("Error increasing quantity:", error);
    }
  };

  // Decrease quantity in PostgreSQL
  const handleDecrease = async (item) => {
    if (item.quantity <= 1) return;

    try {
      const updatedItem = await updateCartItem(
        item.id,
        item.quantity - 1
      );

      dispatch(
        updateCartQuantity({
          id: updatedItem.id,
          quantity: updatedItem.quantity,
        })
      );
    } catch (error) {
      console.error("Error decreasing quantity:", error);
    }
  };

  return (
    <>
      <Navbar />

      <div className="min-h-screen bg-[#131313] p-10">
        <h1
          className="text-white text-5xl mb-10 text-center"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          Your Cart 🛒
        </h1>

        {cart.length === 0 ? (
          <div className="text-center text-gray-400 mt-20 text-2xl">
            No products in cart
          </div>
        ) : (
          <>
            <div className="max-w-6xl mx-auto space-y-6">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="bg-black/40 border border-[#d4af37]/20 rounded-xl p-6 flex flex-col md:flex-row gap-8"
                >
                  <img
                    src={item.product.img}
                    alt={item.product.title}
                    className="w-[240px] h-[240px] object-cover rounded-xl"
                  />

                  <div className="flex-1">
                    <h2 className="text-white text-3xl">
                      {item.product.title}
                    </h2>


{item.product.description && (
  <p className="text-gray-400 text-sm mt-2 line-clamp-3">
    {item.product.description}
  </p>
)}




                    <p className="text-[#d4af37] text-xl mt-2">
                      ₹{item.product.price}
                    </p>

                    <div className="flex items-center gap-4 mt-5">
                      <button
                        onClick={() => handleDecrease(item)}
                        disabled={item.quantity <= 1}
                        className="w-10 h-10 bg-gray-700 text-white rounded-lg disabled:opacity-50"
                      >
                        -
                      </button>

                      <span className="text-white text-xl">
                        {item.quantity}
                      </span>

                      <button
                        onClick={() => handleIncrease(item)}
                        className="w-10 h-10 bg-gray-700 text-white rounded-lg"
                      >
                        +
                      </button>
                    </div>

                    <p className="text-white mt-5">
                      Subtotal: ₹
                      {Number(item.product.price) * item.quantity}
                    </p>

                    <button
                      onClick={() => handleRemove(item.id)}
                      className="text-red-500 mt-3"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="max-w-6xl mx-auto flex justify-end mt-10">
              <div className="w-full md:w-[380px] bg-black/40 border border-[#d4af37]/20 rounded-xl p-6">
                <h2 className="text-white text-2xl font-semibold mb-6">
                  Order Summary
                </h2>

                <div className="flex justify-between text-white mb-4">
                  <span>Total Items</span>
                  <span>{totalItems}</span>
                </div>

                <div className="flex justify-between text-white mb-6">
                  <span>Total Price</span>
                  <span className="text-[#d4af37] text-xl font-bold">
                    ₹{totalPrice}
                  </span>
                </div>

                <button
                  onClick={() => navigate("/checkout")}
                  className="w-full bg-[#d4af37] text-black py-3 rounded-lg font-semibold hover:bg-yellow-500 transition"
                >
                  PROCEED TO ORDER
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default Cart;
