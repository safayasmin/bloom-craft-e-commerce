import api from "./authApi";

// Get logged-in user's cart
export const getCart = async () => {
  const response = await api.get("/cart/");
  return response.data;
};

// Add product (and optional variant/color) to cart
export const addToCart = async (productId, quantity = 1, options = {}) => {
  const payload = {
    product_id: productId,
    quantity,
  };

  if (options?.variantId !== undefined && options?.variantId !== null) {
    payload.variant_id = options.variantId;
  }

  if (typeof options?.selectedColor === "string" && options.selectedColor.trim()) {
    payload.selected_color = options.selectedColor.trim();
  }

  const response = await api.post("/cart/", payload);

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
