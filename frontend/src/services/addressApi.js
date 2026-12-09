
import api from "./authApi";

// GET ADDRESSES
export const getAddresses = async () => {
  const res = await api.get("/addresses/");
  return res.data;
};

// ADD ADDRESS
export const addAddress = async (addressData) => {
  const res = await api.post("/addresses/", addressData);
  return res.data;
};

// UPDATE ADDRESS
export const updateAddress = async (id, addressData) => {
  const res = await api.patch(`/addresses/${id}/`, addressData);
  return res.data;
};

// DELETE ADDRESS
export const deleteAddress = async (id) => {
  const res = await api.delete(`/addresses/${id}/`);
  return res.data;
};
