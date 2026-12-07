
import axios from "axios";

const API = "http://localhost:8000/api/accounts";

// Axios instance
const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// GET CSRF TOKEN
export const getCSRFToken = async () => {
  const res = await api.get("/csrf/");
  return res.data.csrfToken;
};

// REGISTER
export const registerUser = async (userData) => {
  const res = await api.post("/register/", {
    username: userData.username,
    email: userData.email,
    password: userData.password,
    confirm_password: userData.confirmPassword,
  });

  return res.data;
};

// LOGIN
export const loginUser = async (email, password) => {
  const csrfToken = await getCSRFToken();

  const res = await api.post(
    "/login/",
    {
      email,
      password,
    },
    {
      headers: {
        "X-CSRFToken": csrfToken,
      },
    }
  );

  return res.data;
};
