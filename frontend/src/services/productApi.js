import api from "./authApi";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export const resolveProductImageUrl = (url) => {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("/media/")) {
    return `${BACKEND_ORIGIN}${trimmed}`;
  }

  return trimmed;
};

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
