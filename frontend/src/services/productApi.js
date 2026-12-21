import api from "./authApi";

export const getProducts = async (category) => {
  const response = await api.get("/products/", {
    params: category ? { category } : {},
  });
  return response.data;
};

export const getProductById = async (id) => {
  const response = await api.get(`/products/${id}/`);
  return response.data;
};
