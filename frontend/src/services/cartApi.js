
import api from "./authApi";

// Get logged-in user's cart
export const getCart = async () => {
  const response = await api.get("/cart/");
  return response.data;
};

// Add product to cart
export const addToCart = async (productId, quantity = 1) => {
  const response = await api.post("/cart/", {
    product_id: productId,
    quantity,
  });

  return response.data;
};

// Update cart item quantity
export const updateCartItem = async (id, quantity) => {
  const response = await api.patch(`/cart/${id}/`, {
    quantity,
  });

  return response.data;
};

// Remove cart item
export const removeCartItem = async (id) => {
  const response = await api.delete(`/cart/${id}/`);
  return response.data;
};
