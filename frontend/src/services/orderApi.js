import api from "./authApi";

export const getMyOrders = async () => {
  const response = await api.get("/orders/my/");
  return response.data;
};